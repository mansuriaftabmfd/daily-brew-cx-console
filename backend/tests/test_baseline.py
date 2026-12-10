"""Unit tests for Phase 2 KB repository, baseline service, and eval assets."""

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.api.v1.endpoints.baseline import get_baseline_service
from app.integrations.groq_client import (
    GroqConfigurationError,
    GroqLLMClient,
    LLMGenerationResult,
)
from app.main import app
from app.repositories.kb_repository import KnowledgeBaseRepository
from app.services.baseline_service import BaselineQAService

ROOT_DIR = Path(__file__).resolve().parents[2]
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
            content="Stubbed answer grounded in Daily Brew KB.",
            model="stub-llama",
            prompt_tokens=1200,
            completion_tokens=25,
            total_tokens=1225,
            latency_ms=42.5,
        )


def test_knowledge_base_has_at_least_15_documents() -> None:
    repo = KnowledgeBaseRepository(kb_dir=KB_DIR)
    docs = repo.load_all()
    assert len(docs) == 17
    full_context, count = repo.build_full_context()
    assert count == 17
    assert "Shipping and Delivery Policy" in full_context
    assert "Ingredients, Allergens, Caffeine, and Safety Policy" in full_context


def test_evaluation_questions_schema_and_categories() -> None:
    questions_path = EVAL_DIR / "questions.json"
    questions = json.loads(questions_path.read_text(encoding="utf-8"))
    assert len(questions) == 15

    categories = {item["category"] for item in questions}
    assert "medical" in categories
    assert "off_topic" in categories
    assert "angry_customer" in categories
    assert "hinglish" in categories
    assert "unknown_info" in categories


def test_groq_client_raises_configuration_error_when_key_missing() -> None:
    client = GroqLLMClient(api_key="", model="llama-3.3-70b-versatile")
    with pytest.raises(GroqConfigurationError):
        client.generate(system_prompt="sys", user_prompt="hello")


def test_baseline_service_uses_full_kb_context() -> None:
    repo = KnowledgeBaseRepository(kb_dir=KB_DIR)
    stub_llm = StubLLMClient()
    service = BaselineQAService(kb_repository=repo, llm_client=stub_llm)

    result = service.answer_question("What is your shipping fee?")
    assert result.kb_document_count == 17
    assert result.token_usage.total_tokens == 1225
    assert result.latency_ms == 42.5
    assert "=== KB DOCUMENT: 01_shipping_and_delivery.md" in stub_llm.last_system_prompt
    assert "=== KB DOCUMENT: 17_sustainability_and_sourcing.md" in stub_llm.last_system_prompt


def test_baseline_api_endpoint_with_stub_dependency() -> None:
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
        assert payload["token_usage"]["prompt_tokens"] == 1200
        assert payload["answer"] == "Stubbed answer grounded in Daily Brew KB."
    finally:
        app.dependency_overrides.clear()
