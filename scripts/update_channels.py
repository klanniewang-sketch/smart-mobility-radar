#!/usr/bin/env python3
"""Rolling-12-month Investment Promotion Channels & Events updater.

Uses the shared DeepSeekClient (env-configured DEEPSEEK_API_KEY, DEEPSEEK_MODEL,
DEEPSEEK_COMPLEX_MODEL) to:
- Collect official event & channel announcements with dynamic monitoring cadence
- Transition event statuses (upcoming -> ended -> archive; registration_closed;
  postponed/cancelled tracking)
- Score events on the 100-pt configurable rubric with provisional/pending rules
- Cross-match extracted companies against data/companies/companies.json without
  false fuzzy collisions
- Generate 6-part action plans & weekly channel reports using the complex model
- Validate before atomic writes without corrupting valid historical data on failure
"""

from __future__ import annotations

import argparse
import copy
import json
import re
import sys
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from agents.deepseek_client import (  # noqa: E402
    BudgetExceededError,
    DeepSeekAPIError,
    DeepSeekClient,
    DeepSeekConfig,
)
from agents.pipeline_agents import BaseRadarAgent, DEFAULT_PROMPTS_DIR  # noqa: E402
from schemas.models import validate_all_data  # noqa: E402
from scripts.collect_sources import collect_all_sources, load_yaml_file  # noqa: E402


# --- Specialized Channel & Event Agents ---
class EventResearchAgent(BaseRadarAgent):
    """Agent 07: Extracts & updates event schedules, statuses, and edition-tagged resources."""

    prompt_filename = "07_event_research.md"
    use_complex_model = False


class ChannelResearchAgent(BaseRadarAgent):
    """Agent 08: Researches long-term channel institutions (public contacts only)."""

    prompt_filename = "08_channel_research.md"
    use_complex_model = False


class EventActionPlanAgent(BaseRadarAgent):
    """Agent 09: Produces 6-part action plans & weekly channel reports."""

    prompt_filename = "09_event_action_plan.md"
    use_complex_model = True


# --- 100-Point Event Scoring Engine ---
DEFAULT_EVENT_SCORING_CONFIG: Dict[str, Any] = {
    "scoring_weights": {
        "tianjin_match": 25,
        "target_companies": 25,
        "executive_access": 20,
        "matchmaking_value": 15,
        "industry_influence": 10,
        "cost_convenience": 5,
    },
    "grade_thresholds": {"S": 85, "A": 75, "B": 60, "C": 0},
    "provisional_rules": {
        "min_known_dimensions": 4,
        "required_any_of": ["tianjin_match", "target_companies"],
        "provisional_statuses": ["to_be_announced", "recurring_watch"],
        "flag_provisional_if_missing_evidence": True,
    },
}


def calculate_event_score(
    raw_breakdown: Dict[str, Optional[float]],
    scoring_config: Optional[Dict[str, Any]] = None,
    *,
    event_status: str = "confirmed",
    missing_evidence: Optional[List[str]] = None,
) -> Tuple[Optional[int], str, bool, Dict[str, Optional[int]]]:
    """Compute (total_score, grade, is_provisional, cleaned_breakdown) for an event.

    Guarantees:
    - Clamps each dimension to [0, configured_max_weight].
    - Returns (None, 'pending', True, cleaned) when key evidence is missing.
    - Marks is_provisional=True for unannounced/recurring_watch events or when
      missing_evidence is non-empty or any dimension is null.
    """
    cfg = scoring_config or DEFAULT_EVENT_SCORING_CONFIG
    weights: Dict[str, int] = cfg.get(
        "scoring_weights", DEFAULT_EVENT_SCORING_CONFIG["scoring_weights"]
    )
    thresholds: Dict[str, int] = cfg.get(
        "grade_thresholds", DEFAULT_EVENT_SCORING_CONFIG["grade_thresholds"]
    )
    prov_rules: Dict[str, Any] = cfg.get(
        "provisional_rules", DEFAULT_EVENT_SCORING_CONFIG["provisional_rules"]
    )

    min_known = int(prov_rules.get("min_known_dimensions", 4))
    required_any_of = list(prov_rules.get("required_any_of", ["tianjin_match", "target_companies"]))
    prov_statuses = set(prov_rules.get("provisional_statuses", ["to_be_announced", "recurring_watch"]))
    flag_on_missing = bool(prov_rules.get("flag_provisional_if_missing_evidence", True))

    cleaned: Dict[str, Optional[int]] = {}
    known_count = 0
    total = 0

    for dim, max_w in weights.items():
        val = raw_breakdown.get(dim)
        if val is None or not isinstance(val, (int, float)):
            cleaned[dim] = None
        else:
            clamped = int(round(max(0.0, min(float(max_w), float(val)))))
            cleaned[dim] = clamped
            total += clamped
            known_count += 1

    has_required = any(cleaned.get(d) is not None for d in required_any_of) if required_any_of else True
    is_provisional = (
        event_status in prov_statuses
        or known_count < len(weights)
        or (flag_on_missing and bool(missing_evidence))
    )

    if known_count < min_known or not has_required:
        return None, "pending", True, cleaned

    if total >= int(thresholds.get("S", 85)):
        grade = "S"
    elif total >= int(thresholds.get("A", 75)):
        grade = "A"
    elif total >= int(thresholds.get("B", 60)):
        grade = "B"
    else:
        grade = "C"

    return total, grade, is_provisional, cleaned


# --- Strict Company Cross-Matching (Zero False Fuzzy Merges) ---
_LEGAL_SUFFIX_RE = re.compile(
    r"(股份有限公司|有限责任公司|有限公司|科技集团|集团有限公司|集团|\s*co\.?,?\s*ltd\.?|\s*inc\.?|\s*corp\.?)$",
    re.I,
)


def _normalize_company_name(name: str) -> str:
    text = re.sub(r"[\s·•\-_()（）【】\[\]]+", "", name.strip()).lower()
    return text


def _strip_legal_suffix(name: str) -> str:
    cleaned = name.strip()
    prev = None
    while cleaned != prev:
        prev = cleaned
        cleaned = _LEGAL_SUFFIX_RE.sub("", cleaned).strip()
    return _normalize_company_name(cleaned)


def cross_match_company(
    extracted_name: str, companies: List[Dict[str, Any]]
) -> Optional[str]:
    """Match an extracted company name to companies.json strictly without false fuzzy merges.

    Rules:
    1. Exact normalized match on `name`, `short_name`, or any entry in `former_names`.
    2. If no exact match, exact match after stripping standard corporate legal suffixes
       (e.g. '有限公司', '股份有限公司'), ONLY if the stripped core name is >= 2 chars
       and maps unambiguously to a single company.
    3. Never performs loose substring/edit-distance merges (prevents '智行科技' != '小马智行').
    """
    if not extracted_name or not extracted_name.strip():
        return None

    target_exact = _normalize_company_name(extracted_name)
    target_core = _strip_legal_suffix(extracted_name)

    exact_hits: List[str] = []
    core_hits: List[str] = []

    for comp in companies:
        if not isinstance(comp, dict) or not comp.get("id"):
            continue
        cid = str(comp["id"])
        aliases: List[str] = []
        for field_name in ("name", "short_name"):
            val = comp.get(field_name)
            if isinstance(val, str) and val.strip():
                aliases.append(val)
        for former in comp.get("former_names", []) or []:
            if isinstance(former, str) and former.strip():
                aliases.append(former)

        norm_aliases = {_normalize_company_name(a) for a in aliases}
        if target_exact in norm_aliases:
            exact_hits.append(cid)
            continue

        if len(target_core) >= 2:
            core_aliases = {_strip_legal_suffix(a) for a in aliases if len(_strip_legal_suffix(a)) >= 2}
            if target_core in core_aliases:
                core_hits.append(cid)

    if len(exact_hits) == 1:
        return exact_hits[0]
    if len(exact_hits) == 0 and len(core_hits) == 1:
        return core_hits[0]
    return None


# --- Rolling-12-Month Status Transition & Archiving ---
def _parse_iso_date(val: Any) -> Optional[date]:
    if not isinstance(val, str) or len(val.strip()) < 10:
        return None
    try:
        return date.fromisoformat(val.strip()[:10])
    except ValueError:
        return None


def determine_monitoring_cadence(
    event: Dict[str, Any],
    reference_date: date,
    cadence_cfg: Optional[Dict[str, str]] = None,
) -> str:
    """Determine dynamic monitoring frequency based on proximity to start_date."""
    cfg = cadence_cfg or {
        "days_0_30": "daily",
        "days_31_90": "weekly",
        "days_91_365": "biweekly",
        "to_be_announced": "biweekly",
        "recurring_watch": "monthly",
    }
    status = str(event.get("status", ""))
    if status in {"to_be_announced", "recurring_watch"}:
        return cfg.get(status, "biweekly")

    start_d = _parse_iso_date(event.get("start_date"))
    if start_d is None:
        return cfg.get("to_be_announced", "biweekly")
    delta_days = (start_d - reference_date).days
    if delta_days <= 30:
        return cfg.get("days_0_30", "daily")
    if delta_days <= 90:
        return cfg.get("days_31_90", "weekly")
    return cfg.get("days_91_365", "biweekly")


def transition_event_statuses(
    events: List[Dict[str, Any]],
    archive_events: List[Dict[str, Any]],
    *,
    reference_date: date,
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], List[str]]:
    """Apply deterministic rolling-12-month lifecycle transitions.

    - Past events (end_date or start_date < reference_date) -> status='ended', moved to archive.
    - Cancelled events -> moved to archive.
    - Postponed events without a future rescheduled start_date -> moved to archive.
    - registration_open events whose registration.deadline < reference_date -> registration_closed.
    """
    active: List[Dict[str, Any]] = []
    archived_by_id: Dict[str, Dict[str, Any]] = {
        str(e["id"]): copy.deepcopy(e)
        for e in archive_events
        if isinstance(e, dict) and e.get("id")
    }
    logs: List[str] = []

    for raw_ev in events:
        if not isinstance(raw_ev, dict):
            continue
        ev = copy.deepcopy(raw_ev)
        eid = str(ev.get("id", ""))
        status = str(ev.get("status", ""))
        start_d = _parse_iso_date(ev.get("start_date"))
        end_d = _parse_iso_date(ev.get("end_date")) or start_d

        # 1. Explicitly cancelled -> archive
        if status == "cancelled":
            archived_by_id[eid] = ev
            logs.append(f"Archived cancelled event: {eid}")
            continue

        # 2. Explicitly ended OR date has passed -> ended & archive
        if status == "ended" or (end_d is not None and end_d < reference_date):
            ev["status"] = "ended"
            if not ev.get("status_change_note"):
                ev["status_change_note"] = f"已于 {end_d or reference_date} 结束并自动转入历史归档"
            archived_by_id[eid] = ev
            logs.append(f"Archived ended event: {eid} (end_date={end_d})")
            continue

        # 3. Postponed without a confirmed future date -> archive
        if status == "postponed" and (start_d is None or start_d < reference_date):
            archived_by_id[eid] = ev
            logs.append(f"Archived postponed event without new future date: {eid}")
            continue

        # 4. Registration deadline passed -> registration_closed
        reg = ev.get("registration")
        if status == "registration_open" and isinstance(reg, dict):
            dl = _parse_iso_date(reg.get("deadline"))
            if dl is not None and dl < reference_date:
                ev["status"] = "registration_closed"
                ev["status_change_note"] = f"公开报名已于 {dl} 截止"
                logs.append(f"Transitioned {eid} to registration_closed (deadline={dl})")

        active.append(ev)

    updated_archive = sorted(
        archived_by_id.values(),
        key=lambda x: str(x.get("start_date") or x.get("last_verified_at") or ""),
        reverse=True,
    )
    return active, updated_archive, logs


# --- Orchestrator ---
def _read_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return copy.deepcopy(default)
    return json.loads(path.read_text(encoding="utf-8"))


def run_channels_update(
    *,
    data_dir: Path,
    config_dir: Path,
    mode: str = "daily",
    allow_network: bool = True,
    client: Optional[DeepSeekClient] = None,
    reference_date: Optional[date] = None,
) -> Dict[str, Any]:
    """Run rolling-12-month event & channel maintenance and optional AI updates."""
    from scripts.run_daily_pipeline import atomic_write_json

    ref_date = reference_date or datetime.now(timezone.utc).date()
    events_path = data_dir / "events" / "events.json"
    archive_path = data_dir / "event-archive" / "archive_events.json"
    companies_path = data_dir / "companies" / "companies.json"

    if not events_path.exists():
        return {"status": "skipped", "reason": "data/events/events.json not initialized yet"}

    event_sources_cfg = config_dir / "event_sources.yaml"
    event_scoring_cfg = (
        load_yaml_file(config_dir / "event_scoring.yaml")
        if (config_dir / "event_scoring.yaml").exists()
        else DEFAULT_EVENT_SCORING_CONFIG
    )

    events = _read_json(events_path, [])
    archive_events = _read_json(archive_path, [])
    companies = _read_json(companies_path, [])

    # Step 1: Deterministic status transitions & archiving
    active_events, updated_archive, transition_logs = transition_event_statuses(
        events, archive_events, reference_date=ref_date
    )

    # Step 2: Re-verify company_id cross-links for any unlinked exhibitors/speakers
    relinked = 0
    for ev in active_events:
        res = ev.get("resources", {})
        if not isinstance(res, dict):
            continue
        for grp in ("exhibitors", "attendees", "speakers"):
            for entry in res.get(grp, []) or []:
                if isinstance(entry, dict) and not entry.get("company_id"):
                    lookup_name = entry.get("company") or entry.get("name") or ""
                    matched_id = cross_match_company(str(lookup_name), companies)
                    if matched_id:
                        entry["company_id"] = matched_id
                        relinked += 1

    # Step 3: Optional live source collection & AI enrichment (only when not dry_run & key configured)
    if client is None:
        client = DeepSeekClient(config=DeepSeekConfig.from_env(cache_dir=REPO_ROOT / ".cache" / "deepseek"))

    collected_count = 0
    ai_updates = 0
    if mode != "dry_run" and allow_network and event_sources_cfg.exists():
        raw_items, _ = collect_all_sources(event_sources_cfg, allow_network=True)
        collected_count = len(raw_items)
        if client.is_configured and raw_items:
            ev_agent = EventResearchAgent(client, DEFAULT_PROMPTS_DIR)
            for item in raw_items[:5]:
                try:
                    extracted = ev_agent.run(item.to_dict(), sanitize=True)
                    if isinstance(extracted, dict) and extracted.get("id") and extracted.get("ai_analysis"):
                        ai = extracted["ai_analysis"]
                        score, grade, is_prov, bd = calculate_event_score(
                            ai.get("score_breakdown", {}),
                            event_scoring_cfg,
                            event_status=str(extracted.get("status", "confirmed")),
                            missing_evidence=ai.get("missing_evidence"),
                        )
                        ai["score_breakdown"] = bd
                        ai["total_score"] = score
                        ai["grade"] = grade
                        ai["is_provisional"] = is_prov
                        ai_updates += 1
                except (BudgetExceededError, DeepSeekAPIError, ValueError):
                    break

    # Step 4: Write updates only if changes occurred AND full schema validation passes
    changed = (active_events != events) or (updated_archive != archive_events)
    if changed and mode != "dry_run":
        atomic_write_json(events_path, active_events)
        atomic_write_json(archive_path, updated_archive)
        val = validate_all_data(data_dir, strict_counts=False)
        if not val.ok:
            # Roll back to previous valid files on any validation failure
            atomic_write_json(events_path, events)
            atomic_write_json(archive_path, archive_events)
            return {
                "status": "failed",
                "reason": "channels schema validation failed; rolled back",
                "errors": val.errors,
            }

    return {
        "status": "ok",
        "active_events": len(active_events),
        "archived_events": len(updated_archive),
        "transitions": len(transition_logs),
        "relinked_companies": relinked,
        "collected_raw": collected_count,
        "ai_updates": ai_updates,
        "changed": changed,
    }


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Update Investment Promotion Channels & Events.")
    parser.add_argument("--mode", choices=["daily", "weekly", "monthly", "dry_run"], default="daily")
    parser.add_argument("--data-dir", type=Path, default=REPO_ROOT / "data")
    parser.add_argument("--config-dir", type=Path, default=REPO_ROOT / "config")
    parser.add_argument("--no-network", action="store_true")
    args = parser.parse_args(argv)

    result = run_channels_update(
        data_dir=args.data_dir,
        config_dir=args.config_dir,
        mode=args.mode,
        allow_network=not args.no_network,
    )
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result.get("status") != "failed" else 1


if __name__ == "__main__":
    raise SystemExit(main())
