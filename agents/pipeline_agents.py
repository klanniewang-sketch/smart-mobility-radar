"""Six logical AI research agents backed by DeepSeek and versioned prompt files."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, Optional

from .deepseek_client import DeepSeekClient, detect_prompt_injection


DEFAULT_PROMPTS_DIR = Path(__file__).resolve().parent.parent / "prompts"


class BaseRadarAgent:
    """Base class for a specialized Smart Mobility Radar logical agent."""

    prompt_filename: str = ""
    use_complex_model: bool = False

    def __init__(
        self,
        client: DeepSeekClient,
        prompts_dir: Path = DEFAULT_PROMPTS_DIR,
    ) -> None:
        self.client = client
        self.prompts_dir = prompts_dir
        self._system_prompt: Optional[str] = None

    @property
    def system_prompt(self) -> str:
        if self._system_prompt is None:
            path = self.prompts_dir / self.prompt_filename
            self._system_prompt = path.read_text(encoding="utf-8")
        return self._system_prompt

    def run(self, payload: Dict[str, Any], *, sanitize: bool = True) -> Dict[str, Any]:
        serialized = json.dumps(payload, ensure_ascii=False, indent=2)
        return self.client.call_json(
            self.system_prompt,
            serialized,
            use_complex_model=self.use_complex_model,
            sanitize=sanitize,
        )


class CollectorCleanerAgent(BaseRadarAgent):
    """Agent 01: Cleans, deduplicates metadata, and classifies raw public intelligence."""

    prompt_filename = "01_collector_cleaner.md"
    use_complex_model = False

    def clean_item(self, raw_item: Dict[str, Any]) -> Dict[str, Any]:
        text_blob = f"{raw_item.get('title', '')}\n{raw_item.get('content', '')}"
        flags = detect_prompt_injection(text_blob)
        result = self.run(raw_item, sanitize=True)
        if flags:
            result["injection_warning"] = True
            result["injection_flags"] = flags
        return result


class PolicyResearcherAgent(BaseRadarAgent):
    """Agent 02: Analyzes national, local, and Tianjin smart-mobility policies."""

    prompt_filename = "02_policy_researcher.md"
    use_complex_model = False


class TechAnalystAgent(BaseRadarAgent):
    """Agent 03: Evaluates autonomous & assisted driving technology breakthroughs."""

    prompt_filename = "03_tech_analyst.md"
    use_complex_model = False


class InvestmentManagerAgent(BaseRadarAgent):
    """Agent 04: Extracts incremental company profile updates and verified relationships."""

    prompt_filename = "04_investment_manager.md"
    use_complex_model = False


class InvestmentAdvisorAgent(BaseRadarAgent):
    """Agent 05: Generates structured opportunity assessments & 9-question Tianjin strategies."""

    prompt_filename = "05_investment_advisor.md"
    use_complex_model = True


class FactAuditorAgent(BaseRadarAgent):
    """Agent 06: Audits upstream outputs for citations, numerical fidelity, and compliance."""

    prompt_filename = "06_fact_auditor.md"
    use_complex_model = True

    def audit(self, record: Dict[str, Any], raw_source: Dict[str, Any]) -> Dict[str, Any]:
        return self.run({"candidate_record": record, "raw_source": raw_source}, sanitize=True)


class PipelineAgentSuite:
    """Convenience container instantiating all 6 logical agents on a shared DeepSeekClient."""

    def __init__(
        self,
        client: DeepSeekClient,
        prompts_dir: Path = DEFAULT_PROMPTS_DIR,
    ) -> None:
        self.client = client
        self.collector = CollectorCleanerAgent(client, prompts_dir)
        self.policy = PolicyResearcherAgent(client, prompts_dir)
        self.tech = TechAnalystAgent(client, prompts_dir)
        self.manager = InvestmentManagerAgent(client, prompts_dir)
        self.advisor = InvestmentAdvisorAgent(client, prompts_dir)
        self.auditor = FactAuditorAgent(client, prompts_dir)
