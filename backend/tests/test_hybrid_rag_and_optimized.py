"""Offline unit tests for BM25, Qdrant, Hybrid RRF, and Optimized Brew Buddy."""

from pathlib import Path

from fastapi.testclient import TestClient

from app.api.v1.endpoints.assistant import get_optimized_assistant_service
from app.integrations.groq_client import GroqLLMClient, LLMGenerationResult
from app.main import app
from app.rag.bm25_retriever import BM25Retriever
from app.rag.hybrid_retriever import HybridKBRetriever
from app.rag.ollama_embedder import OllamaEmbeddingClient, OllamaUnavailableError
from app.rag.qdrant_store import QdrantKBStore
from app.repositories.kb_repository import KBDocument, KnowledgeBaseRepository
from app.services.optimized_assistant_service import OptimizedBrewBuddyService

ROOT_DIR = Path(__file__).resolve().parents[2]
KB_DIR = ROOT_DIR / "kb"


class FakeOllamaEmbedder(OllamaEmbeddingClient):
    """Deterministic local embedder creating unit vectors without network calls."""

    def __init__(self, should_fail: bool = False) -> None:
        super().__init__(model="qwen3-embedding:0.6b")
        self._should_fail = should_fail

    def embed_texts(self, texts: list[str]) -> list[list[float]]:
        if self._should_fail:
            raise OllamaUnavailableError("Ollama offline in test")
        return [self._vec(text) for text in texts]

    def embed_query(self, text: str) -> list[float]:
        if self._should_fail:
            raise OllamaUnavailableError("Ollama offline in test")
        return self._vec(text)

    @staticmethod
    def _vec(text: str) -> list[float]:
        lowered = text.lower()
        return [
            1.0 if ("cold brew" in lowered or "2–6" in lowered or "7 days" in lowered) else 0.1,
            1.0 if ("pregnant" in lowered or "doctor" in lowered or "medicine" in lowered) else 0.1,
            1.0 if ("order" in lowered or "ship" in lowered or "delivery" in lowered) else 0.1,
            1.0 if ("caffeine" in lowered or "150 mg" in lowered or "60 mg" in lowered) else 0.1,
        ]


class RoutingStubGroqClient(GroqLLMClient):
    """Tracks model routing calls without making external Groq API requests."""

    def __init__(self) -> None:
        super().__init__(api_key="stub-key", model="llama-3.3-70b-versatile")
        self.calls: list[tuple[str, str]] = []

    def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        model_override: str | None = None,
    ) -> LLMGenerationResult:
        used_model = model_override or self._model
        self.calls.append((used_model, user_prompt))
        return LLMGenerationResult(
            content=f"Grounded reply via {used_model}.",
            model=used_model,
            prompt_tokens=220,
            completion_tokens=28,
            total_tokens=248,
            latency_ms=35.0,
        )


def test_bm25_and_in_memory_qdrant_hybrid_rrf() -> None:
    docs: list[KBDocument] = KnowledgeBaseRepository(kb_dir=KB_DIR).load_all()
    bm25 = BM25Retriever(documents=docs)
    qdrant = QdrantKBStore(collection_name="test_kb", in_memory=True)

    hybrid = HybridKBRetriever(
        documents=docs,
        bm25_retriever=bm25,
        qdrant_store=qdrant,
        embedder=FakeOllamaEmbedder(should_fail=False),
    )
    res = hybrid.retrieve("How long does cold brew last after opening?", top_k=3)
    assert res.retrieval_mode == "hybrid_rrf"
    assert len(res.hits) == 3
    assert any("01_storage" in hit.doc_id or "12_cold_brew" in hit.doc_id for hit in res.hits)


def test_hybrid_retriever_falls_back_to_bm25_when_ollama_offline() -> None:
    docs = KnowledgeBaseRepository(kb_dir=KB_DIR).load_all()
    hybrid = HybridKBRetriever(
        documents=docs,
        bm25_retriever=BM25Retriever(documents=docs),
        qdrant_store=QdrantKBStore(collection_name="test_kb_fallback", in_memory=True),
        embedder=FakeOllamaEmbedder(should_fail=True),
    )
    res = hybrid.retrieve("How much caffeine in 200 ml cold brew?", top_k=3)
    assert res.retrieval_mode == "bm25_fallback"
    assert len(res.hits) == 3
    assert res.hits[0].doc_id == "05_caffeine"


def test_optimized_service_skip_llm_routing_and_cache() -> None:
    docs = KnowledgeBaseRepository(kb_dir=KB_DIR).load_all()
    retriever = HybridKBRetriever(
        documents=docs,
        bm25_retriever=BM25Retriever(documents=docs),
        qdrant_store=QdrantKBStore(collection_name="test_opt", in_memory=True),
        embedder=FakeOllamaEmbedder(should_fail=False),
    )
    llm = RoutingStubGroqClient()
    service = OptimizedBrewBuddyService(
        retriever=retriever,
        llm_client=llm,
        fast_model="llama-3.1-8b-instant",
        smart_model="llama-3.3-70b-versatile",
        top_k=3,
    )

    # 1. Order status skips LLM completely
    order_res = service.answer_question("where is my order??")
    assert order_res.strategy_used == "skip_llm_order_status"
    assert order_res.token_usage.total_tokens == 0
    assert len(llm.calls) == 0

    # 2. Routine KB query routes to fast_model
    kb_res = service.answer_question("How long does cold brew last after opening?")
    assert kb_res.model_used == "llama-3.1-8b-instant"
    assert len(kb_res.retrieved_kb_ids) == 3
    assert len(llm.calls) == 1

    # 3. Repeated normalized query hits cache (0 tokens)
    cached_res = service.answer_question("how long does cold brew last after opening")
    assert cached_res.cache_hit is True
    assert cached_res.token_usage.total_tokens == 0
    assert len(llm.calls) == 1

    # 4. Sensitive medical query routes to smart_model
    med_res = service.answer_question("I am pregnant, can I drink cold brew?")
    assert med_res.model_used == "llama-3.3-70b-versatile"
    assert len(llm.calls) == 2


def test_assistant_endpoint_with_stub_dependency() -> None:
    docs = KnowledgeBaseRepository(kb_dir=KB_DIR).load_all()
    service = OptimizedBrewBuddyService(
        retriever=HybridKBRetriever(
            documents=docs,
            bm25_retriever=BM25Retriever(documents=docs),
        ),
        llm_client=RoutingStubGroqClient(),
        fast_model="llama-3.1-8b-instant",
        smart_model="llama-3.3-70b-versatile",
        top_k=3,
    )
    app.dependency_overrides[get_optimized_assistant_service] = lambda: service
    try:
        client = TestClient(app)
        res = client.post("/api/v1/assistant/ask", json={"question": "where is my order??"})
        assert res.status_code == 200
        assert res.json()["strategy_used"] == "skip_llm_order_status"
        assert res.json()["token_usage"]["total_tokens"] == 0
    finally:
        app.dependency_overrides.clear()


def test_evaluation_dashboard_endpoint_returns_valid_structure() -> None:
    client = TestClient(app)
    res = client.get("/api/v1/evaluation")
    assert res.status_code == 200
    payload = res.json()
    assert len(payload["questions"]) == 15
    assert "baseline_summary" in payload
    assert "optimized_summary" in payload
