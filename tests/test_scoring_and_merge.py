"""Tests for deterministic opportunity scoring engine and history-preserving company merge."""

from __future__ import annotations

import unittest

from scripts.run_daily_pipeline import calculate_opportunity_score, merge_company_profile


class TestScoringAndMerge(unittest.TestCase):
    def test_scoring_grade_boundaries_and_clamping(self) -> None:
        score_s, grade_s, bd_s = calculate_opportunity_score(
            {
                "industry_match": 25,
                "expansion_signal": 22,
                "tech_value": 18,
                "financial_capital": 13,
                "local_fit": 8,
                "feasibility": 4,
            }
        )
        self.assertEqual(score_s, 90)
        self.assertEqual(grade_s, "S")
        self.assertEqual(bd_s["industry_match"], 25)

        # Out-of-bounds score gets clamped to configured max weight
        score_clamped, grade_clamped, bd_clamped = calculate_opportunity_score(
            {
                "industry_match": 999,
                "expansion_signal": 10,
                "tech_value": 15,
                "financial_capital": 10,
                "local_fit": 5,
                "feasibility": 3,
            }
        )
        self.assertEqual(bd_clamped["industry_match"], 25)
        self.assertEqual(score_clamped, 68)
        self.assertEqual(grade_clamped, "B")

    def test_scoring_returns_pending_when_key_data_missing(self) -> None:
        # Only 3 dimensions known (< min_known_dimensions=4) -> must return pending!
        score, grade, bd = calculate_opportunity_score(
            {
                "industry_match": 22,
                "expansion_signal": None,
                "tech_value": 18,
                "financial_capital": None,
                "local_fit": 8,
                "feasibility": None,
            }
        )
        self.assertIsNone(score)
        self.assertEqual(grade, "pending")
        self.assertIsNone(bd["expansion_signal"])

        # Both required_any_of dimensions (industry_match & expansion_signal) missing -> pending!
        score2, grade2, _ = calculate_opportunity_score(
            {
                "industry_match": None,
                "expansion_signal": None,
                "tech_value": 19,
                "financial_capital": 14,
                "local_fit": 9,
                "feasibility": 5,
            }
        )
        self.assertIsNone(score2)
        self.assertEqual(grade2, "pending")

    def test_incremental_company_merge_preserves_history_and_known_fields(self) -> None:
        existing = {
            "id": "comp-hesai",
            "name": "禾赛科技",
            "financials": {
                "revenue": "2024年营收20.77亿元（公开财报口径）",
                "profitability": "2024年实现全年Non-GAAP盈利",
                "customers_orders": "理想、小米等车企定点",
            },
            "capital": {
                "rounds": [
                    {
                        "round": "纳斯达克IPO",
                        "date": "2023-02-09",
                        "amount": "约1.9亿美元",
                        "investors": ["公开市场"],
                        "source_url": "https://example.com/ipo",
                    }
                ]
            },
            "expansion": {
                "hq": "上海",
                "recent_expansion": "麦克斯韦智造中心投产",
            },
            "relationships": [
                {
                    "target_name": "某主机厂A",
                    "type": "激光雷达定点",
                    "confirmed": False,
                    "source_url": "https://example.com/rumor",
                }
            ],
            "timeline": [
                {
                    "date": "2023-02-09",
                    "event": "纳斯达克挂牌上市",
                    "category": "funding",
                    "source_url": "https://example.com/ipo",
                }
            ],
            "sources": [
                {"title": "IPO公告", "url": "https://example.com/ipo", "date": "2023-02-09"}
            ],
        }

        patch = {
            "company_name": "禾赛科技",
            "financials_patch": {
                "revenue": "未知",  # MUST NOT overwrite existing known revenue!
                "profitability": None,  # MUST NOT overwrite existing profitability!
                "customers_orders": "新增欧洲主机厂定点（公开公告）",
            },
            "relationships_new": [
                {
                    "target_name": "某主机厂A",
                    "type": "激光雷达定点",
                    "confirmed": True,  # Upgrades False -> True
                    "source_url": "https://example.com/official-pr",
                }
            ],
            "timeline_event": {
                "date": "2025-03-01",
                "event": "获得海外头部车企独家激光雷达定点",
                "category": "partnership",
                "source_url": "https://example.com/official-pr",
            },
            "source": {
                "title": "禾赛官方公告",
                "url": "https://example.com/official-pr?utm_source=test",
                "date": "2025-03-01",
            },
        }

        merged = merge_company_profile(existing, patch)
        # Known financials preserved
        self.assertEqual(merged["financials"]["revenue"], "2024年营收20.77亿元（公开财报口径）")
        self.assertEqual(merged["financials"]["profitability"], "2024年实现全年Non-GAAP盈利")
        self.assertEqual(merged["financials"]["customers_orders"], "新增欧洲主机厂定点（公开公告）")
        # Historical capital rounds preserved
        self.assertEqual(len(merged["capital"]["rounds"]), 1)
        # Timeline appended and sorted newest-first without losing 2023 event
        self.assertEqual(len(merged["timeline"]), 2)
        self.assertEqual(merged["timeline"][0]["date"], "2025-03-01")
        self.assertEqual(merged["timeline"][1]["date"], "2023-02-09")
        # Relationship upgraded to confirmed=True without duplication
        self.assertEqual(len(merged["relationships"]), 1)
        self.assertTrue(merged["relationships"][0]["confirmed"])
        # Sources appended
        self.assertEqual(len(merged["sources"]), 2)


if __name__ == "__main__":
    unittest.main()
