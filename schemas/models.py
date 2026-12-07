"""Schema models and deterministic validators for Smart Mobility Investment Radar.

Uses Pydantic v2 models when installed, with a full standard-library validation
engine so schema checks run reliably in both CI (with requirements.txt) and
minimal Python 3.10+ environments.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Tuple

try:
    from pydantic import BaseModel, ConfigDict, Field, ValidationError

    HAS_PYDANTIC = True
except ImportError:  # pragma: no cover - covered in stdlib environments
    BaseModel = object  # type: ignore[assignment]
    ConfigDict = None  # type: ignore[assignment]
    Field = None  # type: ignore[assignment]
    ValidationError = ValueError  # type: ignore[assignment]
    HAS_PYDANTIC = False


# --- Controlled Vocabularies ---
SYSTEM_STATUSES = {"success", "partial", "failed", "no_new_data"}
POLICY_LEVELS = {"national", "local", "tianjin"}
POLICY_STATUSES = {"official", "draft", "not_effective", "repealed"}
TECH_DIRECTIONS = {"autonomous", "assisted"}
TECH_STAGES = {"rd", "pilot", "commercial_validation", "mass_production"}
CHAIN_LAYERS = {"upstream", "midstream", "downstream", "support"}
TIANJIN_STATUSES = {"strong", "weak", "missing"}
COMPANY_ROLES = {"chain_leader", "supporting"}
SIGNAL_CLASSIFICATIONS = {
    "confirmed_project",
    "public_expansion_plan",
    "ai_inferred_opportunity",
}
CREDIBILITY_LEVELS = {"high", "medium", "pending"}
OPPORTUNITY_GRADES = {"S", "A", "B", "C", "pending"}
EVENT_STATUSES = {
    "confirmed",
    "registration_open",
    "upcoming",
    "to_be_announced",
    "recurring_watch",
    "registration_closed",
    "postponed",
    "cancelled",
    "ended",
}
EVENT_ARCHIVE_STATUSES = {"ended", "postponed", "cancelled"}
EVENT_REGION_GROUPS = {"domestic", "international"}
TIANJIN_MATCH_LEVELS = {"high", "medium", "low"}
OUTREACH_PRIORITIES = {"P0", "P1", "P2"}
EVENT_SCORE_DIMS = (
    "tianjin_match",
    "target_companies",
    "executive_access",
    "matchmaking_value",
    "industry_influence",
    "cost_convenience",
)

SECRET_LEAK_PATTERNS = [
    re.compile(r"\bsk-[A-Za-z0-9]{20,}\b"),
    re.compile(r"\bghp_[A-Za-z0-9]{30,}\b"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
]


@dataclass
class ValidationResult:
    """Aggregated validation outcome for a dataset directory or payload."""

    errors: List[str] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)
    checked_files: List[str] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return len(self.errors) == 0

    def add_error(self, message: str) -> None:
        self.errors.append(message)

    def add_warning(self, message: str) -> None:
        self.warnings.append(message)


# --- Pydantic v2 Models (active when pydantic is installed) ---
if HAS_PYDANTIC:

    class _FlexibleModel(BaseModel):
        model_config = ConfigDict(extra="allow")

    class PolicyModel(_FlexibleModel):
        id: str
        title: str
        issuer: str
        level: str
        region: str
        publish_date: str
        status: str
        source_url: str
        core_clauses: List[str]
        credibility: str

    class TechScoresModel(_FlexibleModel):
        maturity: int | float
        commercialization: int | float
        investment_value: int | float

    class TechItemModel(_FlexibleModel):
        id: str
        title: str
        direction: str
        category: str
        publish_date: str
        source_name: str
        source_url: str
        summary: str
        stage: str
        scores: TechScoresModel
        credibility: str

    class ChainNodeModel(_FlexibleModel):
        id: str
        name: str
        layer: str
        description: str
        tianjin_status: str

    class ChainEdgeModel(_FlexibleModel):
        source: str
        target: str
        relation: str
        confirmed: bool

    class ChainModel(_FlexibleModel):
        nodes: List[ChainNodeModel]
        edges: List[ChainEdgeModel]

    class CompanyModel(_FlexibleModel):
        id: str
        name: str
        role: str
        track: str
        chain_layer: str
        tech_profile: Dict[str, Any]
        financials: Dict[str, Any]
        capital: Dict[str, Any]
        expansion: Dict[str, Any]
        investment_research: Dict[str, Any]

    class FundingModel(_FlexibleModel):
        id: str
        company_name: str
        track: str
        round: str
        date: str
        source_url: str
        credibility: str

    class OpportunityModel(_FlexibleModel):
        id: str
        company_name: str
        track: str
        trigger_type: str
        trigger_event: str
        signal_classification: str
        grade: str
        score_breakdown: Dict[str, Any]
        credibility: str
        strategy_9q: Dict[str, Any]
        source_url: str

    class SystemStatusModel(_FlexibleModel):
        last_success_at: Optional[str]
        last_run_at: str
        status: str
        counts: Dict[str, Any]

    class EventModel(_FlexibleModel):
        id: str
        name: str
        event_type: str
        industry: str
        date_display: str
        country: str
        city: str
        region_group: str
        status: str
        registration: Dict[str, Any]
        resources: Dict[str, Any]
        ai_analysis: Dict[str, Any]

    class ChannelModel(_FlexibleModel):
        id: str
        name: str
        category: str
        region: str
        website: str
        background: str
        tianjin_match_level: str
        official_contact: str
        source_url: str


# --- Helper Validators ---
def _is_non_empty_str(value: Any) -> bool:
    return isinstance(value, str) and len(value.strip()) > 0


def _is_valid_url(value: Any) -> bool:
    return isinstance(value, str) and (
        value.startswith("https://") or value.startswith("http://")
    )


def _check_required_keys(
    obj: Dict[str, Any], required: Iterable[str], context: str, result: ValidationResult
) -> None:
    for key in required:
        if key not in obj:
            result.add_error(f"{context}: missing required field '{key}'")


def _check_enum(
    value: Any, allowed: set[str], field_name: str, context: str, result: ValidationResult
) -> None:
    if value not in allowed:
        result.add_error(
            f"{context}: invalid {field_name}='{value}', expected one of {sorted(allowed)}"
        )


def _check_secret_leaks_in_text(text: str, context: str, result: ValidationResult) -> None:
    for pattern in SECRET_LEAK_PATTERNS:
        if pattern.search(text):
            result.add_error(
                f"{context}: potential secret/API key pattern detected ({pattern.pattern})"
            )


def _validate_with_pydantic(model_cls: Any, payload: Any, context: str, result: ValidationResult) -> None:
    if not HAS_PYDANTIC:
        return
    try:
        model_cls.model_validate(payload)
    except ValidationError as exc:
        result.add_error(f"{context}: Pydantic validation failed: {exc}")


# --- Per-Entity Validators ---
def validate_policy_item(item: Any, idx: int, result: ValidationResult) -> None:
    ctx = f"policies[{idx}]"
    if not isinstance(item, dict):
        result.add_error(f"{ctx}: must be an object")
        return
    if HAS_PYDANTIC:
        _validate_with_pydantic(PolicyModel, item, ctx, result)

    _check_required_keys(
        item,
        [
            "id",
            "title",
            "issuer",
            "level",
            "region",
            "publish_date",
            "status",
            "source_url",
            "core_clauses",
            "credibility",
        ],
        ctx,
        result,
    )
    _check_enum(item.get("level"), POLICY_LEVELS, "level", ctx, result)
    _check_enum(item.get("status"), POLICY_STATUSES, "status", ctx, result)
    _check_enum(item.get("credibility"), CREDIBILITY_LEVELS, "credibility", ctx, result)

    if not _is_non_empty_str(item.get("title")):
        result.add_error(f"{ctx}: title must be a non-empty string")
    if not _is_valid_url(item.get("source_url")):
        result.add_error(f"{ctx}: source_url must be a valid http(s) URL")
    if not isinstance(item.get("core_clauses"), list) or len(item["core_clauses"]) == 0:
        result.add_error(f"{ctx}: core_clauses must be a non-empty list")


def validate_tech_item(item: Any, idx: int, result: ValidationResult) -> None:
    ctx = f"tech_items[{idx}]"
    if not isinstance(item, dict):
        result.add_error(f"{ctx}: must be an object")
        return
    if HAS_PYDANTIC:
        _validate_with_pydantic(TechItemModel, item, ctx, result)

    _check_required_keys(
        item,
        [
            "id",
            "title",
            "direction",
            "category",
            "publish_date",
            "source_name",
            "source_url",
            "summary",
            "stage",
            "scores",
            "credibility",
        ],
        ctx,
        result,
    )
    _check_enum(item.get("direction"), TECH_DIRECTIONS, "direction", ctx, result)
    _check_enum(item.get("stage"), TECH_STAGES, "stage", ctx, result)
    _check_enum(item.get("credibility"), CREDIBILITY_LEVELS, "credibility", ctx, result)

    if not _is_valid_url(item.get("source_url")):
        result.add_error(f"{ctx}: source_url must be a valid http(s) URL")

    scores = item.get("scores")
    if not isinstance(scores, dict):
        result.add_error(f"{ctx}: scores must be an object")
    else:
        for dim in ("maturity", "commercialization", "investment_value"):
            val = scores.get(dim)
            if not isinstance(val, (int, float)) or not (0 <= val <= 100):
                result.add_error(f"{ctx}: scores.{dim} must be a number in [0, 100]")


def validate_chain_data(data: Any, result: ValidationResult) -> None:
    ctx = "chain.json"
    if not isinstance(data, dict):
        result.add_error(f"{ctx}: root must be an object")
        return
    if HAS_PYDANTIC:
        _validate_with_pydantic(ChainModel, data, ctx, result)

    nodes = data.get("nodes")
    edges = data.get("edges")
    if not isinstance(nodes, list) or len(nodes) == 0:
        result.add_error(f"{ctx}: nodes must be a non-empty list")
        return
    if not isinstance(edges, list):
        result.add_error(f"{ctx}: edges must be a list")
        return

    node_ids: set[str] = set()
    for i, node in enumerate(nodes):
        nctx = f"{ctx}.nodes[{i}]"
        if not isinstance(node, dict):
            result.add_error(f"{nctx}: must be an object")
            continue
        _check_required_keys(
            node, ["id", "name", "layer", "description", "tianjin_status"], nctx, result
        )
        _check_enum(node.get("layer"), CHAIN_LAYERS, "layer", nctx, result)
        _check_enum(node.get("tianjin_status"), TIANJIN_STATUSES, "tianjin_status", nctx, result)
        nid = node.get("id")
        if _is_non_empty_str(nid):
            if nid in node_ids:
                result.add_error(f"{nctx}: duplicate node id '{nid}'")
            node_ids.add(nid)

    for i, edge in enumerate(edges):
        ectx = f"{ctx}.edges[{i}]"
        if not isinstance(edge, dict):
            result.add_error(f"{ectx}: must be an object")
            continue
        _check_required_keys(edge, ["source", "target", "relation", "confirmed"], ectx, result)
        if not isinstance(edge.get("confirmed"), bool):
            result.add_error(f"{ectx}: confirmed must be a boolean")
        if edge.get("source") not in node_ids:
            result.add_warning(f"{ectx}: source '{edge.get('source')}' not found in nodes")
        if edge.get("target") not in node_ids:
            result.add_warning(f"{ectx}: target '{edge.get('target')}' not found in nodes")


def validate_company_item(item: Any, idx: int, result: ValidationResult) -> None:
    ctx = f"companies[{idx}]"
    if not isinstance(item, dict):
        result.add_error(f"{ctx}: must be an object")
        return
    if HAS_PYDANTIC:
        _validate_with_pydantic(CompanyModel, item, ctx, result)

    _check_required_keys(
        item,
        [
            "id",
            "name",
            "role",
            "track",
            "chain_layer",
            "tech_profile",
            "financials",
            "capital",
            "expansion",
            "investment_research",
        ],
        ctx,
        result,
    )
    _check_enum(item.get("role"), COMPANY_ROLES, "role", ctx, result)
    _check_enum(item.get("chain_layer"), CHAIN_LAYERS, "chain_layer", ctx, result)

    ir = item.get("investment_research")
    if isinstance(ir, dict):
        _check_enum(ir.get("credibility"), CREDIBILITY_LEVELS, "investment_research.credibility", ctx, result)
        score = ir.get("tianjin_match_score")
        if score is not None and (not isinstance(score, (int, float)) or not (0 <= score <= 100)):
            result.add_error(f"{ctx}: investment_research.tianjin_match_score must be in [0, 100] or null")

    relationships = item.get("relationships", [])
    if isinstance(relationships, list):
        for r_idx, rel in enumerate(relationships):
            if isinstance(rel, dict) and not isinstance(rel.get("confirmed"), bool):
                result.add_error(f"{ctx}.relationships[{r_idx}]: confirmed must be boolean")


def validate_funding_item(
    item: Any, idx: int, company_ids: set[str], result: ValidationResult
) -> None:
    ctx = f"funding[{idx}]"
    if not isinstance(item, dict):
        result.add_error(f"{ctx}: must be an object")
        return
    if HAS_PYDANTIC:
        _validate_with_pydantic(FundingModel, item, ctx, result)

    _check_required_keys(
        item, ["id", "company_name", "track", "round", "date", "source_url", "credibility"], ctx, result
    )
    _check_enum(item.get("credibility"), CREDIBILITY_LEVELS, "credibility", ctx, result)
    if not _is_valid_url(item.get("source_url")):
        result.add_error(f"{ctx}: source_url must be a valid http(s) URL")
    cid = item.get("company_id")
    if cid and company_ids and cid not in company_ids:
        result.add_warning(f"{ctx}: company_id '{cid}' not found in companies.json")


def validate_market_data(data: Any, result: ValidationResult) -> None:
    ctx = "market_data.json"
    if not isinstance(data, dict):
        result.add_error(f"{ctx}: root must be an object")
        return
    _check_required_keys(
        data,
        ["market_sizes", "sales_deliveries", "regional_distribution", "trend_series", "tianjin_special"],
        ctx,
        result,
    )
    for idx, entry in enumerate(data.get("market_sizes", [])):
        if isinstance(entry, dict):
            if "caliber" not in entry and "statistical_caliber" not in entry:
                result.add_warning(f"{ctx}.market_sizes[{idx}]: missing statistical caliber field")
            if not _is_valid_url(entry.get("source_url")):
                result.add_warning(f"{ctx}.market_sizes[{idx}]: missing or invalid source_url")


def validate_opportunity_item(
    item: Any, idx: int, company_ids: set[str], result: ValidationResult
) -> None:
    ctx = f"opportunities[{idx}]"
    if not isinstance(item, dict):
        result.add_error(f"{ctx}: must be an object")
        return
    if HAS_PYDANTIC:
        _validate_with_pydantic(OpportunityModel, item, ctx, result)

    _check_required_keys(
        item,
        [
            "id",
            "company_name",
            "track",
            "trigger_type",
            "trigger_event",
            "signal_classification",
            "grade",
            "score_breakdown",
            "credibility",
            "strategy_9q",
            "source_url",
        ],
        ctx,
        result,
    )
    _check_enum(
        item.get("signal_classification"),
        SIGNAL_CLASSIFICATIONS,
        "signal_classification",
        ctx,
        result,
    )
    _check_enum(item.get("grade"), OPPORTUNITY_GRADES, "grade", ctx, result)
    _check_enum(item.get("credibility"), CREDIBILITY_LEVELS, "credibility", ctx, result)
    if not _is_valid_url(item.get("source_url")):
        result.add_error(f"{ctx}: source_url must be a valid http(s) URL")

    total_score = item.get("total_score")
    grade = item.get("grade")
    if grade == "pending":
        if total_score is not None and not isinstance(total_score, (int, float)):
            result.add_error(f"{ctx}: total_score must be null or numeric when grade is 'pending'")
    else:
        if not isinstance(total_score, (int, float)) or not (0 <= total_score <= 100):
            result.add_error(f"{ctx}: total_score must be a number in [0, 100] when grade != 'pending'")

    breakdown = item.get("score_breakdown")
    if isinstance(breakdown, dict):
        expected_dims = (
            "industry_match",
            "expansion_signal",
            "tech_value",
            "financial_capital",
            "local_fit",
            "feasibility",
        )
        for dim in expected_dims:
            if dim not in breakdown:
                result.add_error(f"{ctx}: score_breakdown missing '{dim}'")
            else:
                val = breakdown[dim]
                if val is not None and (not isinstance(val, (int, float)) or val < 0):
                    result.add_error(f"{ctx}: score_breakdown.{dim} must be >= 0 or null")

    strategy = item.get("strategy_9q")
    if isinstance(strategy, dict):
        for q_key in (
            "why_attract",
            "needs",
            "tianjin_offerings",
            "entry_project",
            "local_synergy",
            "fund_needed",
            "scenario_needed",
            "city_comparison",
            "next_steps",
        ):
            if q_key not in strategy:
                result.add_error(f"{ctx}: strategy_9q missing '{q_key}'")

    cid = item.get("company_id")
    if cid and company_ids and cid not in company_ids:
        result.add_warning(f"{ctx}: company_id '{cid}' not found in companies.json")


def validate_event_item(
    item: Any,
    idx: int,
    company_ids: set[str],
    channel_ids: set[str],
    result: ValidationResult,
    *,
    is_archive: bool = False,
) -> None:
    prefix = "archive_events" if is_archive else "events"
    ctx = f"{prefix}[{idx}]"
    if not isinstance(item, dict):
        result.add_error(f"{ctx}: must be an object")
        return
    if HAS_PYDANTIC:
        _validate_with_pydantic(EventModel, item, ctx, result)

    _check_required_keys(
        item,
        [
            "id",
            "name",
            "event_type",
            "industry",
            "date_display",
            "country",
            "city",
            "region_group",
            "status",
            "registration",
            "resources",
            "ai_analysis",
        ],
        ctx,
        result,
    )
    status = item.get("status")
    _check_enum(status, EVENT_STATUSES, "status", ctx, result)
    if is_archive and status not in EVENT_ARCHIVE_STATUSES:
        result.add_error(
            f"{ctx}: archived event status='{status}' must be one of {sorted(EVENT_ARCHIVE_STATUSES)}"
        )
    _check_enum(item.get("region_group"), EVENT_REGION_GROUPS, "region_group", ctx, result)

    start_date = item.get("start_date")
    end_date = item.get("end_date")
    if status in {"to_be_announced", "recurring_watch"}:
        if start_date is not None or end_date is not None:
            result.add_error(
                f"{ctx}: unannounced event (status='{status}') must have start_date=null and end_date=null"
            )
    if isinstance(start_date, str) and isinstance(end_date, str) and start_date > end_date:
        result.add_error(f"{ctx}: start_date '{start_date}' is after end_date '{end_date}'")

    website = item.get("website")
    if website and not _is_valid_url(website):
        result.add_error(f"{ctx}: website must be a valid http(s) URL")

    resources = item.get("resources")
    if isinstance(resources, dict):
        for group_key in ("exhibitors", "attendees", "speakers"):
            entries = resources.get(group_key, [])
            if isinstance(entries, list):
                for e_idx, entry in enumerate(entries):
                    if not isinstance(entry, dict):
                        continue
                    ectx = f"{ctx}.resources.{group_key}[{e_idx}]"
                    if not _is_non_empty_str(str(entry.get("edition", ""))):
                        result.add_error(f"{ectx}: missing 'edition' (must distinguish past vs current edition)")
                    if not _is_valid_url(entry.get("source_url")):
                        result.add_error(f"{ectx}: source_url must be a valid http(s) URL")
                    cid = entry.get("company_id")
                    if cid and company_ids and cid not in company_ids:
                        result.add_error(f"{ectx}: company_id '{cid}' not found in companies.json")

    ai = item.get("ai_analysis")
    if isinstance(ai, dict):
        grade = ai.get("grade")
        _check_enum(grade, OPPORTUNITY_GRADES, "ai_analysis.grade", ctx, result)
        _check_enum(ai.get("credibility"), CREDIBILITY_LEVELS, "ai_analysis.credibility", ctx, result)
        if not isinstance(ai.get("is_provisional"), bool):
            result.add_error(f"{ctx}: ai_analysis.is_provisional must be a boolean")

        breakdown = ai.get("score_breakdown")
        total_score = ai.get("total_score")
        if not isinstance(breakdown, dict):
            result.add_error(f"{ctx}: ai_analysis.score_breakdown must be an object")
        else:
            numeric_vals: List[float] = []
            for dim in EVENT_SCORE_DIMS:
                if dim not in breakdown:
                    result.add_error(f"{ctx}: ai_analysis.score_breakdown missing '{dim}'")
                else:
                    val = breakdown[dim]
                    if val is not None:
                        if not isinstance(val, (int, float)) or val < 0:
                            result.add_error(f"{ctx}: score_breakdown.{dim} must be >= 0 or null")
                        else:
                            numeric_vals.append(float(val))
            if grade == "pending":
                if total_score is not None and not isinstance(total_score, (int, float)):
                    result.add_error(f"{ctx}: total_score must be null or numeric when grade='pending'")
            else:
                if not isinstance(total_score, (int, float)) or not (0 <= total_score <= 100):
                    result.add_error(f"{ctx}: ai_analysis.total_score must be in [0, 100]")
                elif len(numeric_vals) == len(EVENT_SCORE_DIMS):
                    if abs(sum(numeric_vals) - float(total_score)) > 1e-6:
                        result.add_error(
                            f"{ctx}: score_breakdown sum ({sum(numeric_vals)}) != total_score ({total_score})"
                        )

        for cid in ai.get("target_company_ids", []) or []:
            if cid and company_ids and cid not in company_ids:
                result.add_error(f"{ctx}: target_company_ids '{cid}' not found in companies.json")
        for ch_id in ai.get("partner_channel_ids", []) or []:
            if ch_id and channel_ids and ch_id not in channel_ids:
                result.add_error(f"{ctx}: partner_channel_ids '{ch_id}' not found in channels.json")


def validate_channel_item(
    item: Any, idx: int, company_ids: set[str], result: ValidationResult
) -> None:
    ctx = f"channels[{idx}]"
    if not isinstance(item, dict):
        result.add_error(f"{ctx}: must be an object")
        return
    if HAS_PYDANTIC:
        _validate_with_pydantic(ChannelModel, item, ctx, result)

    _check_required_keys(
        item,
        [
            "id",
            "name",
            "category",
            "region",
            "website",
            "background",
            "tianjin_match_level",
            "official_contact",
            "source_url",
        ],
        ctx,
        result,
    )
    _check_enum(item.get("tianjin_match_level"), TIANJIN_MATCH_LEVELS, "tianjin_match_level", ctx, result)
    if not _is_valid_url(item.get("source_url")):
        result.add_error(f"{ctx}: source_url must be a valid http(s) URL")
    for cid in item.get("linked_company_ids", []) or []:
        if cid and company_ids and cid not in company_ids:
            result.add_error(f"{ctx}: linked_company_ids '{cid}' not found in companies.json")


def validate_outreach_list(
    data: Any,
    company_ids: set[str],
    all_event_ids: set[str],
    channel_ids: set[str],
    result: ValidationResult,
) -> None:
    ctx = "outreach_list.json"
    if not isinstance(data, dict):
        result.add_error(f"{ctx}: root must be an object")
        return
    _check_required_keys(data, ["matched_companies", "candidate_companies"], ctx, result)

    matched = data.get("matched_companies", [])
    if isinstance(matched, list):
        for i, m in enumerate(matched):
            mctx = f"{ctx}.matched_companies[{i}]"
            if not isinstance(m, dict):
                result.add_error(f"{mctx}: must be an object")
                continue
            _check_required_keys(m, ["company_id", "company_name", "priority"], mctx, result)
            _check_enum(m.get("priority"), OUTREACH_PRIORITIES, "priority", mctx, result)
            cid = m.get("company_id")
            if cid and company_ids and cid not in company_ids:
                result.add_error(f"{mctx}: company_id '{cid}' not found in companies.json")
            for eid in (m.get("upcoming_event_ids", []) or []) + (m.get("past_event_ids", []) or []):
                if eid and all_event_ids and eid not in all_event_ids:
                    result.add_error(f"{mctx}: event_id '{eid}' not found in events/archive_events")
            for ch_id in m.get("via_channel_ids", []) or []:
                if ch_id and channel_ids and ch_id not in channel_ids:
                    result.add_error(f"{mctx}: channel_id '{ch_id}' not found in channels.json")

    candidates = data.get("candidate_companies", [])
    if isinstance(candidates, list):
        for i, c in enumerate(candidates):
            cctx = f"{ctx}.candidate_companies[{i}]"
            if not isinstance(c, dict):
                result.add_error(f"{cctx}: must be an object")
                continue
            _check_required_keys(c, ["id", "name", "source_url", "status"], cctx, result)
            if not _is_valid_url(c.get("source_url")):
                result.add_error(f"{cctx}: source_url must be a valid http(s) URL")
            seid = c.get("source_event_id")
            if seid and all_event_ids and seid not in all_event_ids:
                result.add_error(f"{cctx}: source_event_id '{seid}' not found in events/archive_events")


def validate_action_plans(
    data: Any,
    company_ids: set[str],
    all_event_ids: set[str],
    channel_ids: set[str],
    result: ValidationResult,
) -> None:
    ctx = "action_plans.json"
    if not isinstance(data, dict):
        result.add_error(f"{ctx}: root must be an object")
        return
    _check_required_keys(data, ["action_plans", "weekly_channel_report"], ctx, result)

    plans = data.get("action_plans", [])
    if isinstance(plans, list):
        for i, p in enumerate(plans):
            pctx = f"{ctx}.action_plans[{i}]"
            if not isinstance(p, dict):
                result.add_error(f"{pctx}: must be an object")
                continue
            _check_required_keys(
                p,
                [
                    "event_id",
                    "event_name",
                    "grade",
                    "is_provisional",
                    "part1_value",
                    "part2_companies",
                    "part3_channels",
                    "part4_schedule",
                    "part5_prep",
                    "part6_conclusion",
                ],
                pctx,
                result,
            )
            eid = p.get("event_id")
            if eid and all_event_ids and eid not in all_event_ids:
                result.add_error(f"{pctx}: event_id '{eid}' not found in events/archive_events")
            for comp in p.get("part2_companies", []) or []:
                if isinstance(comp, dict) and comp.get("company_id") and company_ids:
                    if comp["company_id"] not in company_ids:
                        result.add_error(
                            f"{pctx}: part2_companies company_id '{comp['company_id']}' not found in companies.json"
                        )
            for ch in p.get("part3_channels", []) or []:
                if isinstance(ch, dict) and ch.get("channel_id") and channel_ids:
                    if ch["channel_id"] not in channel_ids:
                        result.add_error(
                            f"{pctx}: part3_channels channel_id '{ch['channel_id']}' not found in channels.json"
                        )


def validate_system_status(
    data: Any,
    actual_counts: Dict[str, int],
    result: ValidationResult,
    strict_counts: bool = True,
) -> None:
    ctx = "system_status.json"
    if not isinstance(data, dict):
        result.add_error(f"{ctx}: root must be an object")
        return
    if HAS_PYDANTIC:
        _validate_with_pydantic(SystemStatusModel, data, ctx, result)

    _check_required_keys(data, ["last_run_at", "status", "counts"], ctx, result)
    _check_enum(data.get("status"), SYSTEM_STATUSES, "status", ctx, result)

    counts = data.get("counts")
    if not isinstance(counts, dict):
        result.add_error(f"{ctx}: counts must be an object")
        return

    # Verify key totals match actual dataset lengths
    checks: List[Tuple[str, str]] = [
        ("monitored_companies", "companies"),
        ("new_opportunities", "opportunities"),
        ("high_priority_opportunities", "high_priority_opportunities"),
    ]
    for status_key, actual_key in checks:
        if status_key in counts and actual_key in actual_counts:
            if counts[status_key] != actual_counts[actual_key]:
                msg = (
                    f"{ctx}: counts.{status_key}={counts[status_key]} "
                    f"does not match actual {actual_key}={actual_counts[actual_key]}"
                )
                if strict_counts:
                    result.add_error(msg)
                else:
                    result.add_warning(msg)


def _load_json_file(path: Path, result: ValidationResult) -> Any:
    if not path.exists():
        result.add_error(f"Missing required data file: {path}")
        return None
    try:
        raw = path.read_text(encoding="utf-8")
    except OSError as exc:
        result.add_error(f"Failed reading {path}: {exc}")
        return None
    _check_secret_leaks_in_text(raw, str(path), result)
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as exc:
        result.add_error(f"Invalid JSON in {path}: {exc}")
        return None
    result.checked_files.append(str(path))
    return data


def validate_all_data(data_dir: Path, strict_counts: bool = True) -> ValidationResult:
    """Validate all dataset JSON files under data_dir."""
    result = ValidationResult()

    policies = _load_json_file(data_dir / "policies" / "policies.json", result)
    tech_items = _load_json_file(data_dir / "technology" / "tech_items.json", result)
    chain = _load_json_file(data_dir / "chain.json", result)
    companies = _load_json_file(data_dir / "companies" / "companies.json", result)
    funding = _load_json_file(data_dir / "funding" / "funding.json", result)
    market = _load_json_file(data_dir / "market" / "market_data.json", result)
    opportunities = _load_json_file(data_dir / "opportunities" / "opportunities.json", result)
    system_status = _load_json_file(data_dir / "status" / "system_status.json", result)

    # Reports & archive (validate JSON structure)
    daily_brief = _load_json_file(data_dir / "reports" / "daily_brief.json", result)
    weekly_reports = _load_json_file(data_dir / "reports" / "weekly_reports.json", result)
    monthly_reports = _load_json_file(data_dir / "reports" / "monthly_reports.json", result)
    history_index = _load_json_file(data_dir / "archive" / "history_index.json", result)

    if isinstance(policies, list):
        for i, item in enumerate(policies):
            validate_policy_item(item, i, result)
    elif policies is not None:
        result.add_error("policies/policies.json: root must be a list")

    if isinstance(tech_items, list):
        for i, item in enumerate(tech_items):
            validate_tech_item(item, i, result)
    elif tech_items is not None:
        result.add_error("technology/tech_items.json: root must be a list")

    if chain is not None:
        validate_chain_data(chain, result)

    company_ids: set[str] = set()
    if isinstance(companies, list):
        for i, item in enumerate(companies):
            validate_company_item(item, i, result)
            if isinstance(item, dict) and _is_non_empty_str(item.get("id")):
                cid = item["id"]
                if cid in company_ids:
                    result.add_error(f"companies[{i}]: duplicate company id '{cid}'")
                company_ids.add(cid)
    elif companies is not None:
        result.add_error("companies/companies.json: root must be a list")

    if isinstance(funding, list):
        for i, item in enumerate(funding):
            validate_funding_item(item, i, company_ids, result)
    elif funding is not None:
        result.add_error("funding/funding.json: root must be a list")

    if market is not None:
        validate_market_data(market, result)

    high_priority = 0
    if isinstance(opportunities, list):
        for i, item in enumerate(opportunities):
            validate_opportunity_item(item, i, company_ids, result)
            if isinstance(item, dict) and item.get("grade") in {"S", "A"}:
                high_priority += 1
    elif opportunities is not None:
        result.add_error("opportunities/opportunities.json: root must be a list")

    if daily_brief is not None and not isinstance(daily_brief, dict):
        result.add_error("reports/daily_brief.json: root must be an object")
    if weekly_reports is not None and not isinstance(weekly_reports, (list, dict)):
        result.add_error("reports/weekly_reports.json: root must be a list or object")
    if monthly_reports is not None and not isinstance(monthly_reports, (list, dict)):
        result.add_error("reports/monthly_reports.json: root must be a list or object")
    if history_index is not None and not isinstance(history_index, (list, dict)):
        result.add_error("archive/history_index.json: root must be a list or object")

    actual_counts = {
        "policies": len(policies) if isinstance(policies, list) else 0,
        "tech_items": len(tech_items) if isinstance(tech_items, list) else 0,
        "companies": len(companies) if isinstance(companies, list) else 0,
        "funding": len(funding) if isinstance(funding, list) else 0,
        "opportunities": len(opportunities) if isinstance(opportunities, list) else 0,
        "high_priority_opportunities": high_priority,
    }

    if system_status is not None:
        validate_system_status(system_status, actual_counts, result, strict_counts=strict_counts)

    # Optional Channels & Events module datasets (validated strictly whenever present)
    channel_paths = {
        "events": data_dir / "events" / "events.json",
        "channels": data_dir / "channels" / "channels.json",
        "outreach": data_dir / "event-companies" / "outreach_list.json",
        "action_plans": data_dir / "event-recommendations" / "action_plans.json",
        "archive_events": data_dir / "event-archive" / "archive_events.json",
    }
    if any(p.exists() for p in channel_paths.values()):
        events_data = _load_json_file(channel_paths["events"], result)
        channels_data = _load_json_file(channel_paths["channels"], result)
        outreach_data = _load_json_file(channel_paths["outreach"], result)
        plans_data = _load_json_file(channel_paths["action_plans"], result)
        archive_events_data = _load_json_file(channel_paths["archive_events"], result)

        channel_ids: set[str] = set()
        if isinstance(channels_data, list):
            for i, ch in enumerate(channels_data):
                validate_channel_item(ch, i, company_ids, result)
                if isinstance(ch, dict) and _is_non_empty_str(ch.get("id")):
                    cid = ch["id"]
                    if cid in channel_ids:
                        result.add_error(f"channels[{i}]: duplicate channel id '{cid}'")
                    channel_ids.add(cid)
        elif channels_data is not None:
            result.add_error("channels/channels.json: root must be a list")

        all_event_ids: set[str] = set()
        if isinstance(events_data, list):
            for i, ev in enumerate(events_data):
                validate_event_item(ev, i, company_ids, channel_ids, result, is_archive=False)
                if isinstance(ev, dict) and _is_non_empty_str(ev.get("id")):
                    eid = ev["id"]
                    if eid in all_event_ids:
                        result.add_error(f"events[{i}]: duplicate event id '{eid}'")
                    all_event_ids.add(eid)
        elif events_data is not None:
            result.add_error("events/events.json: root must be a list")

        if isinstance(archive_events_data, list):
            for i, ev in enumerate(archive_events_data):
                validate_event_item(ev, i, company_ids, channel_ids, result, is_archive=True)
                if isinstance(ev, dict) and _is_non_empty_str(ev.get("id")):
                    all_event_ids.add(ev["id"])
        elif archive_events_data is not None:
            result.add_error("event-archive/archive_events.json: root must be a list")

        if outreach_data is not None:
            validate_outreach_list(outreach_data, company_ids, all_event_ids, channel_ids, result)

        if plans_data is not None:
            validate_action_plans(plans_data, company_ids, all_event_ids, channel_ids, result)

    return result
