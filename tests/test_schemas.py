"""Tests for data schema validation and integrity checks."""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from schemas.models import (
    ValidationResult,
    validate_all_data,
    validate_opportunity_item,
    validate_policy_item,
)


def _write_minimal_valid_dataset(root: Path) -> None:
    files = {
        "policies/policies.json": [
            {
                "id": "pol-001",
                "title": "关于开展智能网联汽车车路云一体化应用试点的通知",
                "issuer": "工业和信息化部等五部门",
                "level": "national",
                "region": "全国",
                "publish_date": "2024-01-17",
                "effective_date": "2024-01-17",
                "status": "official",
                "source_url": "https://www.miit.gov.cn/example",
                "core_clauses": ["支持试点城市建设路侧基础设施"],
                "credibility": "high",
            }
        ],
        "technology/tech_items.json": [
            {
                "id": "tech-001",
                "title": "端到端自动驾驶模型量产上车进展",
                "direction": "assisted",
                "category": "高阶辅助驾驶(NOA)",
                "publish_date": "2025-01-10",
                "source_name": "盖世汽车",
                "source_url": "https://auto.gasgoo.com/example",
                "summary": "多家车企推进一段式端到端辅助驾驶量产验证。",
                "stage": "commercial_validation",
                "scores": {"maturity": 78, "commercialization": 72, "investment_value": 85},
                "credibility": "high",
            }
        ],
        "chain.json": {
            "nodes": [
                {
                    "id": "node-chip",
                    "name": "车规级智驾芯片",
                    "layer": "upstream",
                    "description": "高算力智能驾驶SoC芯片",
                    "tianjin_status": "weak",
                },
                {
                    "id": "node-dc",
                    "name": "智能驾驶域控制器",
                    "layer": "midstream",
                    "description": "多传感器融合计算平台",
                    "tianjin_status": "weak",
                },
            ],
            "edges": [
                {
                    "source": "node-chip",
                    "target": "node-dc",
                    "relation": "芯片供应",
                    "confirmed": True,
                }
            ],
        },
        "companies/companies.json": [
            {
                "id": "comp-horizon",
                "name": "地平线机器人",
                "role": "chain_leader",
                "track": "车规级芯片与算力",
                "chain_layer": "upstream",
                "tech_profile": {"core_tech": "征程系列智驾计算方案"},
                "financials": {"revenue": "未知", "data_notes": "测试样本"},
                "capital": {"rounds": []},
                "expansion": {"hq": "北京"},
                "investment_research": {
                    "tianjin_match_score": 86,
                    "credibility": "high",
                },
                "relationships": [
                    {"target_name": "比亚迪", "type": "芯片定点", "confirmed": True}
                ],
                "timeline": [],
                "sources": [],
            }
        ],
        "funding/funding.json": [
            {
                "id": "fund-001",
                "company_id": "comp-horizon",
                "company_name": "地平线机器人",
                "track": "车规级芯片与算力",
                "round": "港股IPO",
                "date": "2024-10-24",
                "source_url": "https://www.hkexnews.hk/example",
                "credibility": "high",
            }
        ],
        "market/market_data.json": {
            "market_sizes": [
                {
                    "metric": "中国L2级辅助驾驶渗透率",
                    "year": 2024,
                    "caliber": "乘用车新车前装标配口径",
                    "source_url": "https://www.miit.gov.cn/example",
                }
            ],
            "sales_deliveries": [],
            "regional_distribution": [],
            "trend_series": {"days7": [], "days30": [], "days90": []},
            "tianjin_special": {},
        },
        "opportunities/opportunities.json": [
            {
                "id": "opp-001",
                "company_id": "comp-horizon",
                "company_name": "地平线机器人",
                "track": "车规级芯片与算力",
                "trigger_type": "融资扩产",
                "trigger_event": "港股上市后加速征程6量产及生态合作",
                "signal_classification": "ai_inferred_opportunity",
                "total_score": 86,
                "grade": "S",
                "score_breakdown": {
                    "industry_match": 23,
                    "expansion_signal": 21,
                    "tech_value": 19,
                    "financial_capital": 13,
                    "local_fit": 7,
                    "feasibility": 3,
                },
                "credibility": "high",
                "strategy_9q": {
                    "why_attract": "补齐高新区智驾芯片链主环节",
                    "needs": "车规测试认证与京津冀车企生态",
                    "tianjin_offerings": "中汽中心联合测试与信创生态",
                    "entry_project": "京津冀车规软件与测试合作中心",
                    "local_synergy": "中汽中心、天津大学",
                    "fund_needed": "可探索产业基金生态联动",
                    "scenario_needed": "车路云示范场景",
                    "city_comparison": "相较北京研发成本更具优势",
                    "next_steps": "依托中汽中心建立高层对接",
                },
                "source_url": "https://www.hkexnews.hk/example",
            }
        ],
        "status/system_status.json": {
            "last_success_at": "2026-01-01T00:00:00Z",
            "last_run_at": "2026-01-01T00:00:00Z",
            "status": "success",
            "counts": {
                "today_intel": 2,
                "today_policies": 1,
                "monitored_companies": 1,
                "new_funding": 1,
                "new_expansion": 0,
                "new_opportunities": 1,
                "high_priority_opportunities": 1,
            },
        },
        "reports/daily_brief.json": {"date": "2026-01-01", "highlights": []},
        "reports/weekly_reports.json": [],
        "reports/monthly_reports.json": [],
        "archive/history_index.json": [],
    }
    for rel, content in files.items():
        path = root / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(content, ensure_ascii=False, indent=2), encoding="utf-8")


class TestSchemaValidation(unittest.TestCase):
    def test_valid_full_dataset_passes(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            data_dir = Path(tmp)
            _write_minimal_valid_dataset(data_dir)
            result = validate_all_data(data_dir, strict_counts=True)
            self.assertTrue(result.ok, msg=f"Unexpected errors: {result.errors}")
            self.assertEqual(len(result.checked_files), 12)

    def test_invalid_policy_status_rejected(self) -> None:
        res = ValidationResult()
        validate_policy_item(
            {
                "id": "pol-bad",
                "title": "测试政策",
                "issuer": "某部门",
                "level": "national",
                "region": "全国",
                "publish_date": "2025-01-01",
                "status": "rumor",  # invalid enum
                "source_url": "not-a-url",
                "core_clauses": [],
                "credibility": "high",
            },
            0,
            res,
        )
        self.assertFalse(res.ok)
        self.assertGreaterEqual(len(res.errors), 3)

    def test_pending_opportunity_grade_allows_null_score(self) -> None:
        res = ValidationResult()
        validate_opportunity_item(
            {
                "id": "opp-pending",
                "company_name": "某传感器企业",
                "track": "激光雷达与感知传感器",
                "trigger_type": "技术突破",
                "trigger_event": "发布新一代固态激光雷达样机",
                "signal_classification": "ai_inferred_opportunity",
                "total_score": None,
                "grade": "pending",
                "score_breakdown": {
                    "industry_match": 20,
                    "expansion_signal": None,
                    "tech_value": 16,
                    "financial_capital": None,
                    "local_fit": None,
                    "feasibility": None,
                },
                "credibility": "medium",
                "strategy_9q": {
                    "why_attract": "补充传感器环节",
                    "needs": "未知",
                    "tianjin_offerings": "载体与测试",
                    "entry_project": "研发测试合作",
                    "local_synergy": "中汽中心",
                    "fund_needed": "待核实",
                    "scenario_needed": "待核实",
                    "city_comparison": "待核实",
                    "next_steps": "补充尽调",
                },
                "source_url": "https://example.com/news/1",
            },
            0,
            set(),
            res,
        )
        self.assertTrue(res.ok, msg=f"Unexpected errors: {res.errors}")

    def test_system_status_count_mismatch_detected(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            data_dir = Path(tmp)
            _write_minimal_valid_dataset(data_dir)
            status_path = data_dir / "status" / "system_status.json"
            status = json.loads(status_path.read_text(encoding="utf-8"))
            status["counts"]["monitored_companies"] = 999
            status_path.write_text(json.dumps(status), encoding="utf-8")

            result = validate_all_data(data_dir, strict_counts=True)
            self.assertFalse(result.ok)
            self.assertTrue(any("monitored_companies" in e for e in result.errors))


if __name__ == "__main__":
    unittest.main()
