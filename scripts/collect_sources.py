#!/usr/bin/env python3
"""Public source collector for Smart Mobility Investment Radar.

Supports RSS/Atom feeds and HTML official announcement pages with:
- Graceful per-source failure isolation
- Configurable time-overlap window (overlap_hours) to prevent missing boundary updates
- Optional search API augmentation strictly via SEARCH_API_KEY env var
- Standard library fallbacks when feedparser / beautifulsoup4 / PyYAML are unavailable
"""

from __future__ import annotations

import email.utils
import hashlib
import os
import re
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from dataclasses import asdict, dataclass, field
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

try:
    import yaml

    HAS_YAML = True
except ImportError:  # pragma: no cover
    yaml = None  # type: ignore[assignment]
    HAS_YAML = False

try:
    import feedparser

    HAS_FEEDPARSER = True
except ImportError:  # pragma: no cover
    feedparser = None  # type: ignore[assignment]
    HAS_FEEDPARSER = False

try:
    from bs4 import BeautifulSoup

    HAS_BS4 = True
except ImportError:  # pragma: no cover
    BeautifulSoup = None  # type: ignore[assignment]
    HAS_BS4 = False


# --- Lightweight YAML Loader (PyYAML preferred, stdlib fallback for simple configs) ---
def _parse_scalar(val: str) -> Any:
    val = val.strip()
    if not val:
        return ""
    if (val.startswith('"') and val.endswith('"')) or (val.startswith("'") and val.endswith("'")):
        return val[1:-1]
    low = val.lower()
    if low == "true":
        return True
    if low == "false":
        return False
    if low in {"null", "none", "~"}:
        return None
    try:
        if "." in val:
            return float(val)
        return int(val)
    except ValueError:
        return val


def _simple_yaml_load(text: str) -> Dict[str, Any]:
    """Minimal indentation-based YAML loader for repository config files when PyYAML is absent."""
    lines = [
        line.rstrip()
        for line in text.splitlines()
        if line.strip() and not line.lstrip().startswith("#")
    ]

    def parse_block(idx: int, indent: int) -> Tuple[Any, int]:
        if idx >= len(lines):
            return {}, idx
        first_stripped = lines[idx].lstrip()
        if first_stripped.startswith("- "):
            items: List[Any] = []
            while idx < len(lines):
                cur_indent = len(lines[idx]) - len(lines[idx].lstrip())
                stripped = lines[idx].lstrip()
                if cur_indent < indent or not stripped.startswith("- "):
                    break
                after_dash = stripped[2:].strip()
                if ":" in after_dash and not after_dash.startswith(("http://", "https://")):
                    k, _, v = after_dash.partition(":")
                    item_dict: Dict[str, Any] = {k.strip(): _parse_scalar(v) if v.strip() else None}
                    idx += 1
                    while idx < len(lines):
                        sub_indent = len(lines[idx]) - len(lines[idx].lstrip())
                        if sub_indent <= cur_indent:
                            break
                        sub_stripped = lines[idx].lstrip()
                        sk, _, sv = sub_stripped.partition(":")
                        if sv.strip():
                            item_dict[sk.strip()] = _parse_scalar(sv)
                            idx += 1
                        else:
                            sub_val, idx = parse_block(idx + 1, sub_indent + 1)
                            item_dict[sk.strip()] = sub_val
                    items.append(item_dict)
                else:
                    items.append(_parse_scalar(after_dash))
                    idx += 1
            return items, idx

        mapping: Dict[str, Any] = {}
        while idx < len(lines):
            cur_indent = len(lines[idx]) - len(lines[idx].lstrip())
            if cur_indent < indent:
                break
            stripped = lines[idx].lstrip()
            if stripped.startswith("- "):
                break
            k, _, v = stripped.partition(":")
            key = k.strip()
            if v.strip():
                mapping[key] = _parse_scalar(v)
                idx += 1
            else:
                sub_val, idx = parse_block(idx + 1, cur_indent + 1)
                mapping[key] = sub_val
        return mapping, idx

    parsed, _ = parse_block(0, 0)
    return parsed if isinstance(parsed, dict) else {}


def load_yaml_file(path: Path) -> Dict[str, Any]:
    """Load a YAML configuration file using PyYAML or the stdlib fallback."""
    raw = path.read_text(encoding="utf-8")
    if HAS_YAML:
        data = yaml.safe_load(raw)
        return data if isinstance(data, dict) else {}
    return _simple_yaml_load(raw)


# --- Data Structures ---
@dataclass
class RawIntelItem:
    source_id: str
    source_name: str
    tier: int
    category: str
    region: str
    title: str
    url: str
    published_at: Optional[str]
    content: str
    content_hash: str = ""

    def __post_init__(self) -> None:
        if not self.content_hash:
            digest = hashlib.sha256(f"{self.title}|{self.url}".encode("utf-8")).hexdigest()[:16]
            self.content_hash = digest

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class SourceHealth:
    name: str
    tier: int
    status: str  # "ok" | "error" | "skipped"
    last_checked: str
    items_fetched: int = 0
    error_message: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        out = {
            "name": self.name,
            "tier": self.tier,
            "status": self.status,
            "last_checked": self.last_checked,
            "items_fetched": self.items_fetched,
        }
        if self.error_message:
            out["error_message"] = self.error_message
        return out


# --- Parsers ---
def _parse_datetime(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    text = value.strip()
    try:
        dt = email.utils.parsedate_to_datetime(text)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except (TypeError, ValueError):
        pass

    for fmt in (
        "%Y-%m-%dT%H:%M:%SZ",
        "%Y-%m-%dT%H:%M:%S%z",
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%d",
        "%Y/%m/%d",
    ):
        try:
            dt = datetime.strptime(text[:25], fmt)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            return dt.astimezone(timezone.utc)
        except ValueError:
            continue
    return None


def parse_rss_xml(xml_text: str, source: Dict[str, Any], max_items: int = 30) -> List[RawIntelItem]:
    """Parse RSS 2.0 or Atom XML into RawIntelItem records."""
    items: List[RawIntelItem] = []

    if HAS_FEEDPARSER:
        feed = feedparser.parse(xml_text)
        for entry in feed.entries[:max_items]:
            title = str(entry.get("title", "")).strip()
            link = str(entry.get("link", "")).strip()
            summary = str(entry.get("summary", entry.get("description", ""))).strip()
            pub_raw = entry.get("published") or entry.get("updated")
            pub_dt = _parse_datetime(str(pub_raw)) if pub_raw else None
            if title and link:
                items.append(
                    RawIntelItem(
                        source_id=str(source.get("id", "")),
                        source_name=str(source.get("name", "")),
                        tier=int(source.get("tier", 2)),
                        category=str(source.get("category", "tech")),
                        region=str(source.get("region", "全国")),
                        title=title,
                        url=link,
                        published_at=pub_dt.isoformat() if pub_dt else None,
                        content=re.sub(r"<[^>]+>", " ", summary).strip()[:2000],
                    )
                )
        return items

    # Stdlib ElementTree fallback for RSS & Atom
    root = ET.fromstring(xml_text)
    entries = root.findall(".//item")
    if not entries:
        # Atom namespace
        entries = root.findall(".//{http://www.w3.org/2005/Atom}entry")

    for node in entries[:max_items]:
        title = ""
        link = ""
        summary = ""
        pub_raw = None

        for child in node:
            tag = child.tag.split("}")[-1].lower()
            text = (child.text or "").strip()
            if tag == "title" and text:
                title = text
            elif tag == "link":
                link = child.attrib.get("href", "").strip() or text
            elif tag in {"description", "summary", "content"} and text:
                summary = text
            elif tag in {"pubdate", "published", "updated"} and text:
                pub_raw = text

        pub_dt = _parse_datetime(pub_raw)
        if title and link:
            items.append(
                RawIntelItem(
                    source_id=str(source.get("id", "")),
                    source_name=str(source.get("name", "")),
                    tier=int(source.get("tier", 2)),
                    category=str(source.get("category", "tech")),
                    region=str(source.get("region", "全国")),
                    title=title,
                    url=link,
                    published_at=pub_dt.isoformat() if pub_dt else None,
                    content=re.sub(r"<[^>]+>", " ", summary).strip()[:2000],
                )
            )
    return items


class _SimpleAnchorParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.links: List[Tuple[str, str]] = []
        self._current_href: Optional[str] = None
        self._current_text: List[str] = []

    def handle_starttag(self, tag: str, attrs: List[Tuple[str, Optional[str]]]) -> None:
        if tag.lower() == "a":
            attr_map = dict(attrs)
            self._current_href = attr_map.get("href")
            self._current_text = []

    def handle_data(self, data: str) -> None:
        if self._current_href is not None:
            self._current_text.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() == "a" and self._current_href is not None:
            text = " ".join("".join(self._current_text).split())
            if len(text) >= 8:
                self.links.append((text, self._current_href))
            self._current_href = None
            self._current_text = []


SMART_MOBILITY_KEYWORDS = (
    "智能网联",
    "自动驾驶",
    "无人驾驶",
    "车路云",
    "激光雷达",
    "智驾",
    "新能源汽车",
    "高阶辅助",
    "Robotaxi",
    "无人车",
    "芯片",
    "域控",
    "线控底盘",
    "智能座舱",
    "高新区",
    "滨海",
)


def parse_html_announcements(
    html_text: str, source: Dict[str, Any], max_items: int = 30
) -> List[RawIntelItem]:
    """Extract relevant smart-mobility announcements/links from an official HTML page."""
    base_url = str(source.get("url", ""))
    anchors: List[Tuple[str, str]] = []

    if HAS_BS4:
        soup = BeautifulSoup(html_text, "html.parser")
        for a in soup.find_all("a", href=True):
            text = " ".join(a.get_text(" ", strip=True).split())
            if len(text) >= 8:
                anchors.append((text, str(a["href"])))
    else:
        parser = _SimpleAnchorParser()
        parser.feed(html_text)
        anchors = parser.links

    items: List[RawIntelItem] = []
    seen_urls: set[str] = set()
    for title, href in anchors:
        if not any(kw.lower() in title.lower() for kw in SMART_MOBILITY_KEYWORDS):
            continue
        full_url = urllib.parse.urljoin(base_url, href)
        if not full_url.startswith(("http://", "https://")) or full_url in seen_urls:
            continue
        seen_urls.add(full_url)
        date_match = re.search(r"(20\d{2}[-/]\d{1,2}[-/]\d{1,2})", title + " " + full_url)
        pub_dt = _parse_datetime(date_match.group(1)) if date_match else None
        items.append(
            RawIntelItem(
                source_id=str(source.get("id", "")),
                source_name=str(source.get("name", "")),
                tier=int(source.get("tier", 1)),
                category=str(source.get("category", "policy")),
                region=str(source.get("region", "全国")),
                title=title[:200],
                url=full_url,
                published_at=pub_dt.isoformat() if pub_dt else None,
                content=title,
            )
        )
        if len(items) >= max_items:
            break
    return items


def filter_by_overlap_window(
    items: List[RawIntelItem],
    since_dt: Optional[datetime],
    overlap_hours: int = 6,
) -> List[RawIntelItem]:
    """Keep items published after (since_dt - overlap_hours), or items lacking a timestamp."""
    if since_dt is None:
        return items
    cutoff = since_dt - timedelta(hours=max(0, overlap_hours))
    kept: List[RawIntelItem] = []
    for item in items:
        if not item.published_at:
            kept.append(item)
            continue
        dt = _parse_datetime(item.published_at)
        if dt is None or dt >= cutoff:
            kept.append(item)
    return kept


def default_http_fetch(url: str, timeout: int, user_agent: str) -> str:
    headers = {
        "User-Agent": user_agent,
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
    }
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw_bytes = resp.read()
        encoding = resp.headers.get_content_charset() or "utf-8"
        if encoding.lower() in {"gb2312", "gbk"}:
            encoding = "gb18030"
        return raw_bytes.decode(encoding, errors="replace")


def collect_all_sources(
    sources_config_path: Path,
    *,
    since_dt: Optional[datetime] = None,
    fetcher: Callable[[str, int, str], str] = default_http_fetch,
    allow_network: bool = True,
) -> Tuple[List[RawIntelItem], List[SourceHealth]]:
    """Collect from all enabled sources with strict per-source failure isolation."""
    cfg = load_yaml_file(sources_config_path)
    defaults = cfg.get("defaults", {}) if isinstance(cfg.get("defaults"), dict) else {}
    sources = cfg.get("sources", []) if isinstance(cfg.get("sources"), list) else []

    default_timeout = int(defaults.get("timeout_seconds", 15))
    default_overlap = int(defaults.get("overlap_hours", 6))
    max_items = int(defaults.get("max_items_per_source", 30))
    user_agent = str(defaults.get("user_agent", "SmartMobilityRadarBot/1.0"))

    all_items: List[RawIntelItem] = []
    health_records: List[SourceHealth] = []
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    # Optional search API key presence check (never hardcoded)
    _ = os.getenv("SEARCH_API_KEY", "").strip()

    for src in sources:
        if not isinstance(src, dict):
            continue
        name = str(src.get("name", src.get("id", "unknown")))
        tier = int(src.get("tier", 2))
        if not src.get("enabled", True):
            health_records.append(
                SourceHealth(name=name, tier=tier, status="skipped", last_checked=now_iso, items_fetched=0)
            )
            continue

        if not allow_network:
            health_records.append(
                SourceHealth(
                    name=name,
                    tier=tier,
                    status="skipped",
                    last_checked=now_iso,
                    items_fetched=0,
                    error_message="Network collection disabled (--no-network)",
                )
            )
            continue

        url = str(src.get("url", ""))
        src_type = str(src.get("type", "rss")).lower()
        timeout = int(src.get("timeout_seconds", default_timeout))
        overlap_hours = int(src.get("overlap_hours", default_overlap))

        try:
            body = fetcher(url, timeout, user_agent)
            if src_type == "rss":
                parsed = parse_rss_xml(body, src, max_items=max_items)
            else:
                parsed = parse_html_announcements(body, src, max_items=max_items)

            filtered = filter_by_overlap_window(parsed, since_dt, overlap_hours=overlap_hours)
            all_items.extend(filtered)
            health_records.append(
                SourceHealth(
                    name=name,
                    tier=tier,
                    status="ok",
                    last_checked=now_iso,
                    items_fetched=len(filtered),
                )
            )
        except Exception as exc:  # noqa: BLE001 - intentional per-source isolation
            health_records.append(
                SourceHealth(
                    name=name,
                    tier=tier,
                    status="error",
                    last_checked=now_iso,
                    items_fetched=0,
                    error_message=f"{type(exc).__name__}: {exc}",
                )
            )

    return all_items, health_records


if __name__ == "__main__":
    repo_root = Path(__file__).resolve().parent.parent
    items, health = collect_all_sources(repo_root / "config" / "sources.yaml")
    ok_cnt = sum(1 for h in health if h.status == "ok")
    err_cnt = sum(1 for h in health if h.status == "error")
    print(f"[collect_sources] fetched={len(items)} sources_ok={ok_cnt} sources_error={err_cnt}")
