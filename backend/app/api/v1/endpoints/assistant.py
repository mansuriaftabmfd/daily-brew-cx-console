"""API endpoint exposing the optimized Hybrid RAG Brew Buddy assistant."""

from functools import lru_cache
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.config import Settings, get_settings
from app.integrations.groq_client import (
    GroqConfigurationError,
    GroqLLMClient,
    GroqServiceError,
)
from app.rag.bm25_retriever import BM25Retriever
from app.rag.hybrid_retriever import HybridKBRetriever
from app.rag.ollama_embedder import OllamaEmbeddingClient
from app.rag.qdrant_store import QdrantKBStore
from app.repositories.kb_repository import KnowledgeBaseRepository
from app.schemas.assistant import OptimizedAnswerRequest, OptimizedAnswerResponse
from app.services.optimized_assistant_service import OptimizedBrewBuddyService

router = APIRouter(prefix="/assistant", tags=["assistant"])


@lru_cache
def _get_cached_optimized_service() -> OptimizedBrewBuddyService:
    """Build and cache the Hybrid RAG + Answer-Cache assistant instance."""
    settings: Settings = get_settings()
    documents = KnowledgeBaseRepository(kb_dir=settings.kb_dir).load_all()
    bm25 = BM25Retriever(documents=documents)
    qdrant_store = QdrantKBStore(
        collection_name=settings.qdrant_collection_name,
        storage_path=settings.qdrant_path,
    )
    embedder = OllamaEmbeddingClient(
        base_url=settings.ollama_base_url,
        model=settings.ollama_embedding_model,
    )
    retriever = HybridKBRetriever(
        documents=documents,
        bm25_retriever=bm25,
        qdrant_store=qdrant_store,
        embedder=embedder,
    )
    llm_client = GroqLLMClient(
        api_key=settings.groq_api_key,
        model=settings.groq_model,
        temperature=settings.groq_temperature,
        max_tokens=settings.groq_max_tokens,
        timeout_seconds=settings.groq_timeout_seconds,
    )
    return OptimizedBrewBuddyService(
        retriever=retriever,
        llm_client=llm_client,
        fast_model=settings.groq_fast_model,
        smart_model=settings.groq_model,
        top_k=settings.rag_top_k,
    )


def get_optimized_assistant_service() -> OptimizedBrewBuddyService:
    """FastAPI dependency returning the cached optimized assistant service."""
    return _get_cached_optimized_service()


@router.post(
    "/ask",
    response_model=OptimizedAnswerResponse,
    summary="Ask the cost-optimized Hybrid RAG Brew Buddy assistant",
    description=(
        "Uses order-status skip-LLM routing, answer caching, Qdrant + BM25 top-3 "
        "retrieval, and Groq model routing."
    ),
)
def ask_optimized_assistant(
    payload: OptimizedAnswerRequest,
    service: Annotated[
        OptimizedBrewBuddyService, Depends(get_optimized_assistant_service)
    ],
) -> OptimizedAnswerResponse:
    """Answer a customer question using the Phase 3 optimized pipeline."""
    try:
        return service.answer_question(payload.question)
    except GroqConfigurationError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except GroqServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc
