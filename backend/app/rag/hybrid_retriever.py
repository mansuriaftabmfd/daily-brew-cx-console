"""Hybrid retriever combining Dense Qdrant (Ollama) and BM25 via Reciprocal Rank Fusion."""

import logging
from dataclasses import dataclass

from app.rag.bm25_retriever import BM25Retriever, RetrievalHit
from app.rag.ollama_embedder import OllamaEmbeddingClient, OllamaUnavailableError
from app.rag.qdrant_store import QdrantKBStore
from app.repositories.kb_repository import KBDocument

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class HybridRetrievalResult:
    """Top-k retrieved KB documents plus retrieval strategy metadata."""

    hits: list[RetrievalHit]
    retrieval_mode: str


class HybridKBRetriever:
    """Combines Qdrant dense similarity and BM25 sparse search using RRF."""

    def __init__(
        self,
        documents: list[KBDocument],
        bm25_retriever: BM25Retriever,
        qdrant_store: QdrantKBStore | None = None,
        embedder: OllamaEmbeddingClient | None = None,
    ) -> None:
        self._documents = documents
        self._bm25 = bm25_retriever
        self._qdrant = qdrant_store
        self._embedder = embedder
        self._dense_indexed = False

    def retrieve(self, query: str, top_k: int = 3) -> HybridRetrievalResult:
        """Retrieve top-k KB entries using Hybrid RRF, falling back to BM25 if offline."""
        bm25_hits = self._bm25.search(query, top_k=max(top_k * 2, 5))

        if self._qdrant is None or self._embedder is None:
            return HybridRetrievalResult(hits=bm25_hits[:top_k], retrieval_mode="bm25_only")

        try:
            if not self._dense_indexed:
                doc_texts = [f"{doc.title}\n{doc.content}" for doc in self._documents]
                vectors = self._embedder.embed_texts(doc_texts)
                self._qdrant.ensure_indexed(self._documents, vectors)
                self._dense_indexed = True

            query_vector = self._embedder.embed_query(query)
            dense_hits = self._qdrant.search(query_vector, top_k=max(top_k * 2, 5))
            fused = self._reciprocal_rank_fusion(bm25_hits, dense_hits, top_k=top_k)
            return HybridRetrievalResult(hits=fused, retrieval_mode="hybrid_rrf")
        except OllamaUnavailableError as exc:
            logger.warning("Falling back to BM25 retrieval (Ollama unavailable): %s", exc)
            return HybridRetrievalResult(hits=bm25_hits[:top_k], retrieval_mode="bm25_fallback")

    @staticmethod
    def _reciprocal_rank_fusion(
        bm25_hits: list[RetrievalHit],
        dense_hits: list[RetrievalHit],
        top_k: int = 3,
        rrf_k: int = 60,
    ) -> list[RetrievalHit]:
        """Fuse sparse and dense rankings into a single top-k list using RRF."""
        scores: dict[str, float] = {}
        doc_map: dict[str, RetrievalHit] = {}

        for ranked_list in (bm25_hits, dense_hits):
            for rank, hit in enumerate(ranked_list, start=1):
                scores[hit.doc_id] = scores.get(hit.doc_id, 0.0) + (1.0 / (rrf_k + rank))
                if hit.doc_id not in doc_map:
                    doc_map[hit.doc_id] = hit

        ordered_ids = sorted(scores.keys(), key=lambda doc_id: scores[doc_id], reverse=True)
        return [
            RetrievalHit(
                doc_id=doc_map[doc_id].doc_id,
                filename=doc_map[doc_id].filename,
                title=doc_map[doc_id].title,
                content=doc_map[doc_id].content,
                score=round(scores[doc_id], 5),
                source="hybrid_rrf",
            )
            for doc_id in ordered_ids[:top_k]
        ]
