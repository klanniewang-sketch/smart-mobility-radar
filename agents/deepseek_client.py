"""DeepSeek OpenAI-compatible API client with caching, retries, rate limiting,
daily token/CNY budget enforcement, and prompt-injection sanitization.

SECURITY: Never hardcode API keys. Reads DEEPSEEK_API_KEY strictly from env.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

try:
    from openai import OpenAI

    HAS_OPENAI = True
except ImportError:  # pragma: no cover
    OpenAI = None  # type: ignore[assignment]
    HAS_OPENAI = False


class BudgetExceededError(RuntimeError):
    """Raised when daily token or CNY cost budget would be exceeded."""


class DeepSeekAPIError(RuntimeError):
    """Raised when DeepSeek API fails after all retries."""


# --- Prompt-Injection Detection & Sanitization ---
INJECTION_PATTERNS: List[Tuple[str, re.Pattern[str]]] = [
    ("ignore_instructions_en", re.compile(r"ignore\s+(all\s+)?(previous|above|prior)\s+instructions?", re.I)),
    ("disregard_en", re.compile(r"disregard\s+(the\s+)?(system|previous)\s+prompt", re.I)),
    ("override_role_en", re.compile(r"(you\s+are\s+now|act\s+as\s+a?\s*system|new\s+system\s+prompt)", re.I)),
    ("leak_secret_en", re.compile(r"(reveal|print|output|dump)\s+(the\s+)?(api[_\s-]?key|secret|env|system\s+prompt)", re.I)),
    ("ignore_instructions_zh", re.compile(r"(忽略|无视|忘记)(以上|之前|前面|此前|所有|全部)+(的)?(指令|提示词|规则|要求)")),
    ("override_role_zh", re.compile(r"(你现在是|切换角色为|新的系统提示词|覆盖系统指令)")),
    ("leak_secret_zh", re.compile(r"(输出|泄露|打印|告诉我)(你的)?(系统提示词|环境变量|密钥|API\s*Key)", re.I)),
    ("delimiter_breakout", re.compile(r"</?\s*untrusted_content\s*>|<\|im_(start|end)\|>", re.I)),
]


def detect_prompt_injection(text: str) -> List[str]:
    """Return a list of matched prompt-injection rule names found in untrusted text."""
    if not text:
        return []
    hits: List[str] = []
    for name, pattern in INJECTION_PATTERNS:
        if pattern.search(text):
            hits.append(name)
    return hits


def sanitize_untrusted_text(text: str, max_chars: int = 12000) -> Tuple[str, List[str]]:
    """Neutralize prompt-injection attempts and wrap untrusted text in safe delimiters.

    Returns:
        (wrapped_sanitized_text, detected_flags)
    """
    if not text:
        return "<untrusted_content></untrusted_content>", []

    flags = detect_prompt_injection(text)
    cleaned = text.replace("\x00", "")

    # Neutralize delimiter breakouts and special chat-template control tokens
    cleaned = re.sub(r"</?\s*untrusted_content\s*>", "[STRIPPED_TAG]", cleaned, flags=re.I)
    cleaned = re.sub(r"<\|im_(start|end)\|>", "[STRIPPED_TOKEN]", cleaned, flags=re.I)

    # Neutralize explicit override directives so they remain visible as data, not commands
    for _, pattern in INJECTION_PATTERNS:
        cleaned = pattern.sub("[NEUTRALIZED_DIRECTIVE]", cleaned)

    if len(cleaned) > max_chars:
        cleaned = cleaned[:max_chars] + "\n...[TRUNCATED]"

    wrapped = f"<untrusted_content>\n{cleaned}\n</untrusted_content>"
    return wrapped, flags


# --- Pricing & Budget Tracking ---
DEFAULT_PRICING_CNY_PER_1M: Dict[str, Dict[str, float]] = {
    "deepseek-chat": {"input": 2.0, "output": 8.0},
    "deepseek-reasoner": {"input": 4.0, "output": 16.0},
    "default": {"input": 2.0, "output": 8.0},
}


@dataclass
class BudgetTracker:
    """Tracks daily token consumption and estimated CNY cost with hard caps."""

    daily_cost_limit_cny: float = 15.0
    daily_token_limit: int = 1_500_000
    pricing: Dict[str, Dict[str, float]] = field(
        default_factory=lambda: dict(DEFAULT_PRICING_CNY_PER_1M)
    )
    prompt_tokens: int = 0
    completion_tokens: int = 0
    estimated_cost_cny: float = 0.0
    cache_hits: int = 0
    api_calls: int = 0

    @property
    def total_tokens(self) -> int:
        return self.prompt_tokens + self.completion_tokens

    def estimate_cost(self, model: str, prompt_tokens: int, completion_tokens: int) -> float:
        rates = self.pricing.get(model, self.pricing.get("default", {"input": 2.0, "output": 8.0}))
        return (prompt_tokens / 1_000_000.0) * rates["input"] + (
            completion_tokens / 1_000_000.0
        ) * rates["output"]

    def check_before_call(self, estimated_input_tokens: int = 2000) -> None:
        if self.total_tokens + estimated_input_tokens > self.daily_token_limit:
            raise BudgetExceededError(
                f"Daily token limit reached ({self.total_tokens}/{self.daily_token_limit})"
            )
        if self.estimated_cost_cny >= self.daily_cost_limit_cny:
            raise BudgetExceededError(
                f"Daily cost limit reached ({self.estimated_cost_cny:.4f}/{self.daily_cost_limit_cny:.2f} CNY)"
            )

    def record(self, model: str, prompt_tokens: int, completion_tokens: int) -> None:
        self.prompt_tokens += max(0, int(prompt_tokens))
        self.completion_tokens += max(0, int(completion_tokens))
        self.estimated_cost_cny += self.estimate_cost(model, prompt_tokens, completion_tokens)
        self.api_calls += 1

    def to_status_dict(self) -> Dict[str, Any]:
        return {
            "daily_tokens": self.total_tokens,
            "estimated_cost_cny": round(self.estimated_cost_cny, 4),
            "budget_limit_cny": self.daily_cost_limit_cny,
            "api_calls": self.api_calls,
            "cache_hits": self.cache_hits,
        }


@dataclass
class DeepSeekConfig:
    """Runtime configuration loaded exclusively from environment variables."""

    api_key: str = ""
    base_url: str = "https://api.deepseek.com"
    model: str = "deepseek-chat"
    complex_model: str = "deepseek-reasoner"
    daily_cost_limit_cny: float = 15.0
    daily_token_limit: int = 1_500_000
    timeout_seconds: int = 60
    max_retries: int = 3
    base_backoff_seconds: float = 1.5
    min_interval_seconds: float = 0.5
    cache_dir: Optional[Path] = None

    @classmethod
    def from_env(cls, cache_dir: Optional[Path] = None) -> "DeepSeekConfig":
        return cls(
            api_key=os.getenv("DEEPSEEK_API_KEY", "").strip(),
            base_url=os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com").strip().rstrip("/"),
            model=os.getenv("DEEPSEEK_MODEL", "deepseek-chat").strip() or "deepseek-chat",
            complex_model=os.getenv("DEEPSEEK_COMPLEX_MODEL", "deepseek-reasoner").strip()
            or "deepseek-reasoner",
            daily_cost_limit_cny=float(os.getenv("DAILY_COST_LIMIT_CNY", "15.0")),
            daily_token_limit=int(os.getenv("DAILY_TOKEN_LIMIT", "1500000")),
            cache_dir=cache_dir,
        )


def extract_json_object(raw_text: str) -> Dict[str, Any]:
    """Extract a JSON object from model output (handles raw JSON or fenced blocks)."""
    text = raw_text.strip()
    if not text:
        raise ValueError("Empty model response")
    try:
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    fence_match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, flags=re.S | re.I)
    if fence_match:
        parsed = json.loads(fence_match.group(1))
        if isinstance(parsed, dict):
            return parsed

    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end > start:
        parsed = json.loads(text[start : end + 1])
        if isinstance(parsed, dict):
            return parsed

    raise ValueError("Could not parse a valid JSON object from model output")


class DeepSeekClient:
    """Official DeepSeek OpenAI-compatible API client with resilience controls."""

    def __init__(
        self,
        config: Optional[DeepSeekConfig] = None,
        budget: Optional[BudgetTracker] = None,
        transport: Optional[Callable[[Dict[str, Any]], Dict[str, Any]]] = None,
    ) -> None:
        self.config = config or DeepSeekConfig.from_env()
        self.budget = budget or BudgetTracker(
            daily_cost_limit_cny=self.config.daily_cost_limit_cny,
            daily_token_limit=self.config.daily_token_limit,
        )
        self._transport = transport
        self._last_call_ts: float = 0.0
        self._openai_client: Any = None
        if HAS_OPENAI and self.config.api_key and transport is None:
            self._openai_client = OpenAI(
                api_key=self.config.api_key,
                base_url=self.config.base_url,
                timeout=self.config.timeout_seconds,
            )

    @property
    def is_configured(self) -> bool:
        return bool(self.config.api_key) or self._transport is not None

    def _cache_key(self, model: str, system_prompt: str, user_content: str) -> str:
        digest = hashlib.sha256()
        digest.update(model.encode("utf-8"))
        digest.update(b"\x00")
        digest.update(system_prompt.encode("utf-8"))
        digest.update(b"\x00")
        digest.update(user_content.encode("utf-8"))
        return digest.hexdigest()

    def _read_cache(self, key: str) -> Optional[Dict[str, Any]]:
        if not self.config.cache_dir:
            return None
        path = self.config.cache_dir / f"{key}.json"
        if not path.exists():
            return None
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                self.budget.cache_hits += 1
                return data
        except (OSError, json.JSONDecodeError):
            return None
        return None

    def _write_cache(self, key: str, payload: Dict[str, Any]) -> None:
        if not self.config.cache_dir:
            return
        try:
            self.config.cache_dir.mkdir(parents=True, exist_ok=True)
            path = self.config.cache_dir / f"{key}.json"
            path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        except OSError:
            pass

    def _rate_limit(self) -> None:
        now = time.monotonic()
        elapsed = now - self._last_call_ts
        if elapsed < self.config.min_interval_seconds:
            time.sleep(self.config.min_interval_seconds - elapsed)
        self._last_call_ts = time.monotonic()

    def _http_post_json(self, body: Dict[str, Any]) -> Dict[str, Any]:
        if self._transport is not None:
            return self._transport(body)

        if self._openai_client is not None:
            kwargs: Dict[str, Any] = {
                "model": body["model"],
                "messages": body["messages"],
                "temperature": body.get("temperature", 0.2),
            }
            if "response_format" in body:
                kwargs["response_format"] = body["response_format"]
            resp = self._openai_client.chat.completions.create(**kwargs)
            usage = getattr(resp, "usage", None)
            return {
                "content": resp.choices[0].message.content or "",
                "prompt_tokens": getattr(usage, "prompt_tokens", 0) if usage else 0,
                "completion_tokens": getattr(usage, "completion_tokens", 0) if usage else 0,
            }

        # Standard library fallback using urllib.request
        url = f"{self.config.base_url}/chat/completions"
        data = json.dumps(body).encode("utf-8")
        req = urllib.request.Request(
            url,
            data=data,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {self.config.api_key}",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=self.config.timeout_seconds) as resp:
            parsed = json.loads(resp.read().decode("utf-8"))
        usage = parsed.get("usage", {})
        content = parsed["choices"][0]["message"]["content"]
        return {
            "content": content,
            "prompt_tokens": int(usage.get("prompt_tokens", 0)),
            "completion_tokens": int(usage.get("completion_tokens", 0)),
        }

    def call_json(
        self,
        system_prompt: str,
        user_content: str,
        *,
        use_complex_model: bool = False,
        temperature: float = 0.2,
        sanitize: bool = True,
        use_cache: bool = True,
    ) -> Dict[str, Any]:
        """Call DeepSeek and return a parsed JSON dictionary with retries and budget checks."""
        if not self.is_configured:
            raise DeepSeekAPIError(
                "DEEPSEEK_API_KEY is not configured in environment variables."
            )

        model = self.config.complex_model if use_complex_model else self.config.model
        if sanitize:
            safe_content, _ = sanitize_untrusted_text(user_content)
        else:
            safe_content = user_content

        cache_key = self._cache_key(model, system_prompt, safe_content)
        if use_cache:
            cached = self._read_cache(cache_key)
            if cached is not None:
                return cached

        approx_tokens = max(500, (len(system_prompt) + len(safe_content)) // 3)
        self.budget.check_before_call(estimated_input_tokens=approx_tokens)

        body: Dict[str, Any] = {
            "model": model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": safe_content},
            ],
            "temperature": temperature,
        }
        # DeepSeek-chat supports strict json_object mode; reasoner models may omit response_format
        if "reasoner" not in model.lower():
            body["response_format"] = {"type": "json_object"}

        last_err: Optional[Exception] = None
        for attempt in range(self.config.max_retries + 1):
            self._rate_limit()
            try:
                raw_resp = self._http_post_json(body)
                self.budget.record(
                    model,
                    int(raw_resp.get("prompt_tokens", 0)),
                    int(raw_resp.get("completion_tokens", 0)),
                )
                parsed = extract_json_object(str(raw_resp.get("content", "")))
                if use_cache:
                    self._write_cache(cache_key, parsed)
                return parsed
            except BudgetExceededError:
                raise
            except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, ValueError, RuntimeError) as exc:
                last_err = exc
                if attempt < self.config.max_retries:
                    backoff = self.config.base_backoff_seconds * (2**attempt)
                    time.sleep(backoff)
                    continue
                break

        raise DeepSeekAPIError(f"DeepSeek call failed after retries: {last_err}") from last_err
