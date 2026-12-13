"""BM25 sparse keyword retriever over Daily Brew knowledge-base documents."""

import re
from dataclasses import dataclass

from rank_bm25 import BM25Okapi

from app.repositories.kb_repository import KBDocument


@dataclass(frozen=True)
class RetrievalHit:
    """Single retrieved KB document with rank score and source mode."""

    doc_id: str
    filename: str
    title: str
    content: str
    score: float
    source: str


def tokenize(text: str) -> list[str]:
    """Lowercase alphanumeric tokenizer suitable for English and Hinglish queries."""
    return re.findall(r"[a-z0-9]+", text.lower())


class BM25Retriever:
    """In-memory BM25 sparse retriever built from KnowledgeBaseRepository documents."""

    def __init__(self, documents: list[KBDocument]) -> None:
        self._documents = documents
        corpus = [tokenize(f"{doc.title} {doc.content}") for doc in documents]
        self._bm25 = BM25Okapi(corpus)

    def search(self, query: str, top_k: int = 3) -> list[RetrievalHit]:
        """Return the top-k highest-scoring documents for the query."""
        tokens = tokenize(query)
        if not tokens or not self._documents:
            return []

        scores = self._bm25.get_scores(tokens)
        ranked = sorted(
            zip(self._documents, scores, strict=True),
            key=lambda pair: float(pair[1]),
            reverse=True,
        )
        return [
            RetrievalHit(
                doc_id=doc.doc_id,
                filename=doc.filename,
                title=doc.title,
                content=doc.content,
                score=round(float(score), 4),
                source="bm25",
            )
            for doc, score in ranked[:top_k]
        ]
