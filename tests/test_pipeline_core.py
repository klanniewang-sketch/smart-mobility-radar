"""Tests for deduplication, clustering, RSS/HTML parsing, overlap window, and public sync."""

from __future__ import annotations

import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path

from scripts.collect_sources import (
    RawIntelItem,
    collect_all_sources,
    filter_by_overlap_window,
    parse_html_announcements,
    parse_rss_xml,
)
from scripts.run_daily_pipeline import canonicalize_url, deduplicate_and_cluster_items
from scripts.sync_public_data import sync_data_to_public


class TestPipelineCore(unittest.TestCase):
    def test_canonicalize_url_strips_tracking_params(self) -> None:
        u1 = "https://auto.gasgoo.com/news/12345?utm_source=wechat&id=42#top"
        u2 = "https://auto.gasgoo.com/news/12345/?id=42&utm_medium=share"
        self.assertEqual(canonicalize_url(u1), canonicalize_url(u2))

    def test_deduplicate_and_cluster_prefers_tier1(self) -> None:
        items = [
            RawIntelItem(
                source_id="media-1",
                source_name="某媒体",
                tier=2,
                category="policy",
                region="全国",
                title="工信部等五部门发布智能网联汽车车路云一体化应用试点通知",
                url="https://media.example.com/a?utm_source=x",
                published_at="2025-03-01T08:00:00+00:00",
                content="媒体转载内容",
            ),
            RawIntelItem(
                source_id="miit",
                source_name="工信部",
                tier=1,
                category="policy",
                region="全国",
                title="工信部等五部门发布智能网联汽车车路云一体化应用试点工作通知",
                url="https://www.miit.gov.cn/a",
                published_at="2025-03-01T07:00:00+00:00",
                content="官方原文",
            ),
            # Exact URL duplicate with tracking query
            RawIntelItem(
                source_id="media-1-dup",
                source_name="某媒体",
                tier=2,
                category="policy",
                region="全国",
                title="完全不同的标题但同URL",
                url="https://media.example.com/a?utm_campaign=dup",
                published_at="2025-03-01T09:00:00+00:00",
                content="重复",
            ),
        ]
        clusters = deduplicate_and_cluster_items(items)
        self.assertEqual(len(clusters), 1)
        self.assertEqual(clusters[0]["primary"].source_id, "miit")
        self.assertEqual(clusters[0]["cluster_size"], 2)

    def test_rss_and_html_parsers_and_overlap_window(self) -> None:
        rss_xml = """<?xml version="1.0" encoding="UTF-8"?>
        <rss version="2.0"><channel><title>Auto Feed</title>
          <item>
            <title>地平线发布新一代智驾芯片方案</title>
            <link>https://example.com/rss/1</link>
            <pubDate>Sat, 01 Mar 2025 10:00:00 GMT</pubDate>
            <description>芯片量产进展</description>
          </item>
          <item>
            <title>两周前的旧新闻</title>
            <link>https://example.com/rss/old</link>
            <pubDate>Mon, 10 Feb 2025 10:00:00 GMT</pubDate>
            <description>旧闻</description>
          </item>
        </channel></rss>"""
        parsed = parse_rss_xml(rss_xml, {"id": "rss1", "name": "RSS", "tier": 2})
        self.assertEqual(len(parsed), 2)

        since = datetime(2025, 3, 1, 12, 0, tzinfo=timezone.utc)
        kept = filter_by_overlap_window(parsed, since, overlap_hours=6)
        self.assertEqual(len(kept), 1)
        self.assertEqual(kept[0].url, "https://example.com/rss/1")

        html = """<html><body>
          <a href="/doc/1.html">关于天津滨海高新区推进智能网联汽车车路云协同发展的通知 2025-03-01</a>
          <a href="/other.html">天气预报</a>
        </body></html>"""
        html_items = parse_html_announcements(
            html, {"id": "tj", "name": "天津高新区", "tier": 1, "url": "https://www.tht.gov.cn/"}
        )
        self.assertEqual(len(html_items), 1)
        self.assertEqual(html_items[0].url, "https://www.tht.gov.cn/doc/1.html")

    def test_per_source_failure_isolation(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            cfg = Path(tmp) / "sources.yaml"
            cfg.write_text(
                """
defaults:
  timeout_seconds: 5
  overlap_hours: 6
sources:
  - id: good
    name: 正常信源
    tier: 1
    type: html
    url: https://good.example.com/
    enabled: true
  - id: bad
    name: 故障信源
    tier: 2
    type: rss
    url: https://bad.example.com/rss
    enabled: true
""",
                encoding="utf-8",
            )

            def fake_fetcher(url: str, timeout: int, ua: str) -> str:
                if "bad.example.com" in url:
                    raise TimeoutError("simulated timeout")
                return '<a href="/p1">天津滨海高新区智能网联汽车自动驾驶测试公告</a>'

            items, health = collect_all_sources(cfg, fetcher=fake_fetcher, allow_network=True)
            self.assertEqual(len(items), 1)
            status_map = {h.name: h.status for h in health}
            self.assertEqual(status_map["正常信源"], "ok")
            self.assertEqual(status_map["故障信源"], "error")

    def test_sync_public_data_copies_and_cleans_stale(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            data_dir = Path(tmp) / "data"
            public_dir = Path(tmp) / "public" / "data"
            (data_dir / "status").mkdir(parents=True)
            (data_dir / "status" / "system_status.json").write_text("{}", encoding="utf-8")
            (public_dir / "stale").mkdir(parents=True)
            (public_dir / "stale" / "old.json").write_text("{}", encoding="utf-8")

            count = sync_data_to_public(data_dir, public_dir)
            self.assertEqual(count, 1)
            self.assertTrue((public_dir / "status" / "system_status.json").exists())
            self.assertFalse((public_dir / "stale" / "old.json").exists())


if __name__ == "__main__":
    unittest.main()
