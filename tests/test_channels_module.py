"""Unit tests for the Investment Promotion Channels & Events module."""

from __future__ import annotations

import json
import re
import tempfile
import unittest
from datetime import date
from pathlib import Path

from schemas.models import ValidationResult, validate_all_data, validate_event_item
from scripts.collect_sources import load_yaml_file
from scripts.update_channels import (
    calculate_event_score,
    cross_match_company,
    determine_monitoring_cadence,
    transition_event_statuses,
)
from tests.test_schemas import _write_minimal_valid_dataset

REPO_ROOT = Path(__file__).resolve().parent.parent


def _sample_event(
    eid: str = "evt-wicv-2027",
    status: str = "confirmed",
    start_date: str | None = "2027-09-18",
    end_date: str | None = "2027-09-20",
    deadline: str | None = "2027-09-10",
    is_provisional: bool = False,
) -> dict:
    return {
        "id": eid,
        "name": "2027世界智能网联汽车大会 (WICV)",
        "english_name": "World Intelligent Connected Vehicles Conference 2027",
        "event_type": "国家级产业大会",
        "industry": "智能网联汽车与自动驾驶",
        "tech_directions": ["自动驾驶", "车路云一体化"],
        "start_date": start_date,
        "end_date": end_date,
        "date_display": f"{start_date} 至 {end_date}" if start_date else "预计2027年Q3，具体日期待官宣",
        "country": "中国",
        "city": "北京",
        "region_group": "domestic",
        "venue": "北京亦创国际会展中心",
        "organizers": ["工业和信息化部", "交通运输部", "北京市人民政府"],
        "website": "https://www.wicv.cn/",
        "status": status,
        "registration": {
            "start_date": "2027-07-01",
            "deadline": deadline,
            "fee": "专业观众免费预约",
            "method": "官网在线登记",
            "url": "https://www.wicv.cn/",
            "official_contact": "官网秘书处公开通道",
        },
        "resources": {
            "exhibitors": [
                {
                    "name": "地平线机器人",
                    "company_id": "comp-horizon",
                    "booth": "待核实",
                    "edition": "2026往届参考",
                    "source_url": "https://www.wicv.cn/",
                }
            ],
            "attendees": [],
            "speakers": [],
        },
        "ai_analysis": {
            "tianjin_match": "高度契合京津冀车路云协同与智驾芯片招商方向",
            "chain_segments": ["车规级芯片", "车路云一体化"],
            "target_company_ids": ["comp-horizon"],
            "partner_channel_ids": ["ch-catarc"],
            "total_score": 88,
            "grade": "S",
            "is_provisional": is_provisional,
            "missing_evidence": [],
            "score_breakdown": {
                "tianjin_match": 23,
                "target_companies": 22,
                "executive_access": 18,
                "matchmaking_value": 12,
                "industry_influence": 9,
                "cost_convenience": 4,
            },
            "score_rationale": {
                "tianjin_match": "京津冀协同核心平台",
                "target_companies": "覆盖头部智驾与芯片企业",
                "executive_access": "部委及车企高层参会",
                "matchmaking_value": "设闭门对接会",
                "industry_influence": "国家级标杆大会",
                "cost_convenience": "京津城际通勤便利",
            },
            "credibility": "high",
            "attendance_mode": "高层带队+专题招商小组",
            "next_steps": ["会前确认2027正式展商名单"],
        },
    }


def _write_channels_dataset(root: Path) -> None:
    files = {
        "events/events.json": [_sample_event()],
        "channels/channels.json": [
            {
                "id": "ch-catarc",
                "name": "中国汽车技术研究中心有限公司（中汽中心）",
                "category": "公共技术服务平台",
                "region": "天津",
                "website": "https://www.catarc.ac.cn/",
                "background": "位于天津的国家级汽车行业标准、检测与咨询机构。",
                "business_focus": "智能网联标准、测试认证、产业咨询",
                "key_industries": ["智能网联汽车"],
                "linked_company_ids": ["comp-horizon"],
                "core_resources": ["国家级汽车检测认证中心"],
                "official_contact": "官网公开商务联络通道",
                "tianjin_match_level": "high",
                "source_url": "https://www.catarc.ac.cn/",
            }
        ],
        "event-companies/outreach_list.json": {
            "matched_companies": [
                {
                    "company_id": "comp-horizon",
                    "company_name": "地平线机器人",
                    "role": "chain_leader",
                    "track": "车规级芯片与算力",
                    "upcoming_event_ids": ["evt-wicv-2027"],
                    "past_event_ids": ["evt-past-2026"],
                    "via_channel_ids": ["ch-catarc"],
                    "priority": "P0",
                    "outreach_angle": "依托中汽中心联合测试切入",
                }
            ],
            "candidate_companies": [
                {
                    "id": "cand-001",
                    "name": "某新兴固态激光雷达初创企业",
                    "industry": "激光雷达与感知传感器",
                    "source_event_id": "evt-wicv-2027",
                    "source_event_name": "2027世界智能网联汽车大会 (WICV)",
                    "source_url": "https://www.wicv.cn/",
                    "status": "pending_verification",
                }
            ],
        },
        "event-recommendations/action_plans.json": {
            "action_plans": [
                {
                    "event_id": "evt-wicv-2027",
                    "event_name": "2027世界智能网联汽车大会 (WICV)",
                    "generated_at": "2026-12-07",
                    "grade": "S",
                    "is_provisional": False,
                    "part1_value": {"why_attend": "国家级行业平台"},
                    "part2_companies": [{"company_id": "comp-horizon", "company_name": "地平线机器人"}],
                    "part3_channels": [{"channel_id": "ch-catarc", "name": "中汽中心"}],
                    "part4_schedule": {"recommended_dates": "2027-09-18"},
                    "part5_prep": {"companies_to_research": ["地平线机器人"]},
                    "part6_conclusion": {
                        "recommend_attend": True,
                        "manual_verify_items": ["确认官方最新展位图与议程"],
                    },
                }
            ],
            "weekly_channel_report": {
                "period": "2026-12-07 至 2026-12-13",
                "title": "智慧出行产业招商活动及渠道周报",
                "summary": "本周重点关注京津冀与长三角核心活动。",
            },
        },
        "event-archive/archive_events.json": [
            _sample_event(
                eid="evt-past-2026",
                status="ended",
                start_date="2026-10-17",
                end_date="2026-10-19",
                deadline="2026-10-10",
            )
        ],
    }
    for rel, content in files.items():
        path = root / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(content, ensure_ascii=False, indent=2), encoding="utf-8")


class TestChannelsModule(unittest.TestCase):
    def test_full_17_file_dataset_validation_passes(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            data_dir = Path(tmp)
            _write_minimal_valid_dataset(data_dir)
            _write_channels_dataset(data_dir)
            result = validate_all_data(data_dir, strict_counts=True)
            self.assertTrue(result.ok, msg=f"Unexpected errors: {result.errors}")
            self.assertEqual(len(result.checked_files), 17)

    def test_event_schema_rejects_fabricated_dates_and_bad_score_sum(self) -> None:
        res = ValidationResult()
        bad_ev = _sample_event(
            eid="evt-bad",
            status="to_be_announced",
            start_date="2027-05-01",  # MUST be null when to_be_announced!
            end_date="2027-05-03",
        )
        bad_ev["ai_analysis"]["total_score"] = 99  # sum of breakdown is 88 -> mismatch!
        bad_ev["resources"]["exhibitors"][0]["edition"] = ""  # missing edition!
        validate_event_item(bad_ev, 0, {"comp-horizon"}, {"ch-catarc"}, res)
        self.assertFalse(res.ok)
        joined = " | ".join(res.errors)
        self.assertIn("start_date=null", joined)
        self.assertIn("score_breakdown sum", joined)
        self.assertIn("missing 'edition'", joined)

    def test_event_scoring_engine_and_provisional_rules(self) -> None:
        cfg = load_yaml_file(REPO_ROOT / "config" / "event_scoring.yaml")

        # Confirmed complete event -> S grade, non-provisional
        score, grade, is_prov, bd = calculate_event_score(
            {
                "tianjin_match": 24,
                "target_companies": 23,
                "executive_access": 18,
                "matchmaking_value": 12,
                "industry_influence": 9,
                "cost_convenience": 4,
            },
            cfg,
            event_status="confirmed",
            missing_evidence=[],
        )
        self.assertEqual(score, 90)
        self.assertEqual(grade, "S")
        self.assertFalse(is_prov)
        self.assertEqual(sum(v for v in bd.values() if v is not None), 90)

        # Unannounced event -> provisional=True even with complete breakdown
        score2, grade2, is_prov2, _ = calculate_event_score(
            {
                "tianjin_match": 20,
                "target_companies": 20,
                "executive_access": 15,
                "matchmaking_value": 12,
                "industry_influence": 8,
                "cost_convenience": 4,
            },
            cfg,
            event_status="to_be_announced",
            missing_evidence=["2027官方日期尚未公布"],
        )
        self.assertEqual(score2, 79)
        self.assertEqual(grade2, "A")
        self.assertTrue(is_prov2)

        # Missing key dimensions -> grade='pending', total_score=None, is_provisional=True
        score3, grade3, is_prov3, _ = calculate_event_score(
            {
                "tianjin_match": 20,
                "target_companies": None,
                "executive_access": None,
                "matchmaking_value": 10,
                "industry_influence": None,
                "cost_convenience": 4,
            },
            cfg,
            event_status="confirmed",
        )
        self.assertIsNone(score3)
        self.assertEqual(grade3, "pending")
        self.assertTrue(is_prov3)

    def test_rolling_12_month_status_transitions_and_archiving(self) -> None:
        ref = date(2026, 12, 7)
        events = [
            _sample_event("evt-ended", status="upcoming", start_date="2026-11-01", end_date="2026-11-03"),
            _sample_event("evt-reg-close", status="registration_open", start_date="2026-12-20", end_date="2026-12-22", deadline="2026-12-01"),
            _sample_event("evt-cancelled", status="cancelled", start_date="2027-03-01", end_date="2027-03-03"),
            _sample_event("evt-postponed-nodate", status="postponed", start_date=None, end_date=None),
            _sample_event("evt-active", status="confirmed", start_date="2027-04-15", end_date="2027-04-17"),
        ]
        active, archived, logs = transition_event_statuses(events, [], reference_date=ref)

        active_ids = {e["id"] for e in active}
        archived_map = {e["id"]: e for e in archived}
        self.assertEqual(active_ids, {"evt-reg-close", "evt-active"})
        self.assertEqual(set(archived_map.keys()), {"evt-ended", "evt-cancelled", "evt-postponed-nodate"})
        self.assertEqual(archived_map["evt-ended"]["status"], "ended")
        self.assertEqual(archived_map["evt-cancelled"]["status"], "cancelled")
        self.assertEqual(archived_map["evt-postponed-nodate"]["status"], "postponed")

        reg_ev = next(e for e in active if e["id"] == "evt-reg-close")
        self.assertEqual(reg_ev["status"], "registration_closed")
        self.assertGreaterEqual(len(logs), 4)

        # Monitoring cadence checks
        self.assertEqual(determine_monitoring_cadence(reg_ev, ref), "daily")
        self.assertEqual(
            determine_monitoring_cadence(
                _sample_event("evt-60d", start_date="2027-02-01", end_date="2027-02-02"), ref
            ),
            "weekly",
        )
        self.assertEqual(
            determine_monitoring_cadence(
                _sample_event("evt-active", start_date="2027-04-15", end_date="2027-04-17"), ref
            ),
            "biweekly",
        )

    def test_company_cross_matching_no_false_fuzzy_collisions(self) -> None:
        companies = [
            {"id": "comp-pony", "name": "小马智行", "short_name": "Pony.ai", "former_names": ["北京小马智行科技有限公司"]},
            {"id": "comp-weride", "name": "文远知行", "short_name": "WeRide", "former_names": []},
            {"id": "comp-horizon", "name": "地平线机器人", "short_name": "地平线", "former_names": ["北京地平线机器人技术研发有限公司"]},
        ]
        # Exact, short_name, former_name, and legal suffix matches succeed
        self.assertEqual(cross_match_company("小马智行", companies), "comp-pony")
        self.assertEqual(cross_match_company("Pony.ai", companies), "comp-pony")
        self.assertEqual(cross_match_company("北京小马智行科技有限公司", companies), "comp-pony")
        self.assertEqual(cross_match_company("地平线机器人有限公司", companies), "comp-horizon")

        # Unrelated or partial names MUST NOT falsely collide
        self.assertIsNone(cross_match_company("智行科技", companies))
        self.assertIsNone(cross_match_company("地平线传媒有限公司", companies))
        self.assertIsNone(cross_match_company("小马物流", companies))

    def test_new_configs_prompts_and_zero_secret_leaks(self) -> None:
        ev_sources = load_yaml_file(REPO_ROOT / "config" / "event_sources.yaml")
        self.assertIn("monitoring_cadence", ev_sources)
        self.assertIn("monitored_industries", ev_sources)
        self.assertGreaterEqual(len(ev_sources.get("sources", [])), 10)

        for fname in ("07_event_research.md", "08_channel_research.md", "09_event_action_plan.md"):
            p = REPO_ROOT / "prompts" / fname
            self.assertTrue(p.exists(), f"Missing prompt file: {p}")
            content = p.read_text(encoding="utf-8")
            self.assertIn("<untrusted_content>", content)
            self.assertIsNone(re.search(r"\bsk-[A-Za-z0-9]{20,}\b", content))


if __name__ == "__main__":
    unittest.main()
