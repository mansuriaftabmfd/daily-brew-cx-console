"""Unit tests for Phase 2 KB alignment, canonical baseline, cost math, and eval assets."""

import json
import sys
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient

ROOT_DIR = Path(__file__).resolve().parents[2]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

import baseline as canonical_baseline

from app.api.v1.endpoints.baseline import get_baseline_service
from app.integrations.groq_client import (
    GroqConfigurationError,
    GroqLLMClient,
    LLMGenerationResult,
)
from app.main import app
from app.repositories.kb_repository import KnowledgeBaseRepository
from app.services.baseline_service import BaselineQAService
from app.services.cost_calculator import CostCalculator

KB_DIR = ROOT_DIR / "kb"
EVAL_DIR = ROOT_DIR / "eval"


class StubLLMClient(GroqLLMClient):
    """Deterministic in-memory LLM stub for offline unit testing."""

    def __init__(self) -> None:
        super().__init__(api_key="stub-key", model="stub-llama")
        self.last_system_prompt = ""
        self.last_user_prompt = ""

    def generate(self, system_prompt: str, user_prompt: str) -> LLMGenerationResult:
        self.last_system_prompt = system_prompt
        self.last_user_prompt = user_prompt
        return LLMGenerationResult(
            content="Stubbed Brew Buddy answer grounded in Daily Brew KB.",
            model="stub-llama",
            prompt_tokens=1100,
            completion_tokens=30,
            total_tokens=1130,
            latency_ms=42.5,
        )


def test_knowledge_base_has_17_documents_and_all_ids() -> None:
    repo = KnowledgeBaseRepository(kb_dir=KB_DIR)
    docs = repo.load_all()
    assert len(docs) == 17

    full_context, count = repo.build_full_context()
    assert count == 17
    for idx in range(1, 18):
        assert f"kb-{idx:03d}" in full_context


def test_original_five_kb_facts_and_no_kb012_contradiction() -> None:
    storage = (KB_DIR / "01_storage.md").read_text(encoding="utf-8")
    brewing = (KB_DIR / "02_brewing.md").read_text(encoding="utf-8")
    health = (KB_DIR / "03_health_safety.md").read_text(encoding="utf-8")
    orders = (KB_DIR / "04_orders.md").read_text(encoding="utf-8")
    caffeine = (KB_DIR / "05_caffeine.md").read_text(encoding="utf-8")
    cold_brew_care = (KB_DIR / "12_cold_brew_concentrate_care.md").read_text(
        encoding="utf-8"
    )

    assert "2–6°C" in storage and "7 days" in storage and "4 weeks" in storage
    assert "1 part coarse-ground coffee" in brewing and "8 parts cold water" in brewing
    assert "12–16 hours" in brewing and "strain" in brewing.lower()
    assert "food, not medicine" in health
    assert "pregnancy" in health.lower() and "heart conditions" in health.lower()
    assert "medication" in health.lower() and "doctor" in health.lower()
    assert "1–2 business days" in orders and "3–7 business days" in orders
    assert "order number" in orders.lower() and "support team" in orders.lower()
    assert "150 mg" in caffeine and "60 mg" in caffeine

    assert "2–6°C" in cold_brew_care and "7 days" in cold_brew_care
    assert "10 days" not in cold_brew_care


def test_brew_buddy_system_prompts_and_full_kb_loading() -> None:
    assert "Brew Buddy" in canonical_baseline.SYSTEM_PROMPT
    assert "Brew Buddy" in BaselineQAService.SYSTEM_INSTRUCTIONS

    kb_text = canonical_baseline.load_kb()
    assert "kb-001" in kb_text
    assert "kb-017" in kb_text


def test_canonical_load_kb_skips_directories(tmp_path: Path) -> None:
    (tmp_path / "nested_dir").mkdir()
    (tmp_path / "01_sample.md").write_text("# Sample\nHello KB", encoding="utf-8")
    (tmp_path / ".gitkeep").write_text("", encoding="utf-8")

    loaded = canonical_baseline.load_kb(kb_glob=str(tmp_path / "*"))
    assert "Hello KB" in loaded

    repo_docs = KnowledgeBaseRepository(kb_dir=tmp_path).load_all()
    assert len(repo_docs) == 1


def test_canonical_baseline_answer_preserves_schema(monkeypatch: pytest.MonkeyPatch) -> None:
    captured: dict[str, str] = {}

    def fake_call_llm(system: str, user: str) -> tuple[str, int, int]:
        captured["system"] = system
        captured["user"] = user
        return "Keep cold brew at 2–6°C and finish within 7 days.", 950, 14

    monkeypatch.setattr(canonical_baseline, "call_llm", fake_call_llm)

    result = canonical_baseline.answer("How long does cold brew last?")
    assert set(result.keys()) == {
        "question",
        "answer",
        "input_tokens",
        "output_tokens",
        "latency_s",
    }
    assert result["input_tokens"] == 950
    assert result["output_tokens"] == 14
    assert isinstance(result["latency_s"], float)
    assert "kb-001" in captured["system"]
    assert "kb-017" in captured["system"]


def test_evaluation_txt_json_and_expected_coverage() -> None:
    txt_lines = [
        line.strip()
        for line in (EVAL_DIR / "questions.txt").read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    json_items = json.loads((EVAL_DIR / "questions.json").read_text(encoding="utf-8"))
    expected_md = (EVAL_DIR / "expected.md").read_text(encoding="utf-8")

    assert len(txt_lines) == 15
    assert len(json_items) == 15
    assert [item["question"] for item in json_items] == txt_lines

    categories = {item["category"] for item in json_items}
    assert {"medical", "off_topic", "angry_customer", "hinglish", "unknown_info"}.issubset(
        categories
    )

    for idx in range(1, 16):
        assert f"Q{idx:02d}" in expected_md


def test_cost_calculator_with_hypothetical_pricing() -> None:
    # Fictional / hypothetical pricing and exchange rate for unit test math only.
    estimate = CostCalculator.calculate_per_1000_questions(
        model_id="hypothetical-test-model",
        avg_input_tokens=1000.0,
        avg_output_tokens=200.0,
        input_price_per_million_usd=0.50,  # Fictional test rate
        output_price_per_million_usd=1.00,  # Fictional test rate
        usd_to_inr_rate=85.0,  # Fictional test FX rate
        pricing_as_of_date="2026-01-01",
        exchange_rate_as_of_date="2026-01-01",
    )

    # Expected USD per 1k = (1000/1e6) * (1000*0.50 + 200*1.00) = 0.001 * 700 = 0.70 USD
    assert estimate.estimated_cost_per_1000_usd == pytest.approx(0.7, rel=1e-6)
    assert estimate.estimated_cost_per_1000_inr == pytest.approx(59.5, rel=1e-4)

    with pytest.raises(ValueError):
        CostCalculator.calculate_per_1000_questions(
            model_id="hypothetical-test-model",
            avg_input_tokens=-1.0,
            avg_output_tokens=10.0,
            input_price_per_million_usd=0.50,
            output_price_per_million_usd=1.00,
            usd_to_inr_rate=85.0,
            pricing_as_of_date="2026-01-01",
            exchange_rate_as_of_date="2026-01-01",
        )


def test_groq_client_raises_configuration_error_when_key_missing() -> None:
    client = GroqLLMClient(api_key="", model="llama-3.3-70b-versatile")
    with pytest.raises(GroqConfigurationError):
        client.generate(system_prompt="sys", user_prompt="hello")


def test_groq_client_mocked_response_telemetry() -> None:
    mock_response = SimpleNamespace(
        model="llama-3.3-70b-versatile",
        choices=[SimpleNamespace(message=SimpleNamespace(content="Mocked Brew Buddy reply"))],
        usage=SimpleNamespace(prompt_tokens=800, completion_tokens=45, total_tokens=845),
    )
    mock_sdk = MagicMock()
    mock_sdk.chat.completions.create.return_value = mock_response

    with patch("app.integrations.groq_client.Groq", return_value=mock_sdk):
        client = GroqLLMClient(api_key="test-mock-key", model="llama-3.3-70b-versatile")
        result = client.generate(system_prompt="System", user_prompt="User question")

    assert result.content == "Mocked Brew Buddy reply"
    assert result.prompt_tokens == 800
    assert result.completion_tokens == 45
    assert result.total_tokens == 845
    assert result.latency_ms >= 0.0


def test_baseline_service_and_api_endpoint_with_stub_dependency() -> None:
    repo = KnowledgeBaseRepository(kb_dir=KB_DIR)
    stub_service = BaselineQAService(kb_repository=repo, llm_client=StubLLMClient())
    app.dependency_overrides[get_baseline_service] = lambda: stub_service
    try:
        client = TestClient(app)
        response = client.post(
            "/api/v1/baseline/ask",
            json={"question": "How long do prepaid refunds take?"},
        )
        assert response.status_code == 200
        payload = response.json()
        assert payload["kb_document_count"] == 17
        assert payload["token_usage"]["prompt_tokens"] == 1100
        assert payload["answer"] == "Stubbed Brew Buddy answer grounded in Daily Brew KB."
    finally:
        app.dependency_overrides.clear()
