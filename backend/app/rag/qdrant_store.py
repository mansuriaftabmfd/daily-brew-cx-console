"""Qdrant dense vector store wrapper supporting local disk or in-memory storage."""

import uuid
from pathlib import Path

from qdrant_client import QdrantClient
from qdrant_client.models import Distance, PointStruct, VectorParams

from app.rag.bm25_retriever import RetrievalHit
from app.repositories.kb_repository import KBDocument


class QdrantKBStore:
    """Manages Qdrant vector collection indexing and cosine similarity search."""

    def __init__(
        self,
        collection_name: str = "daily_brew_kb",
        storage_path: Path | None = None,
        in_memory: bool = False,
    ) -> None:
        self._collection_name = collection_name
        if in_memory:
            self._client = QdrantClient(":memory:")
        else:
            if storage_path is None:
                raise ValueError("storage_path is required when in_memory=False.")
            storage_path.mkdir(parents=True, exist_ok=True)
            self._client = QdrantClient(path=str(storage_path))

    def ensure_indexed(
        self,
        documents: list[KBDocument],
        vectors: list[list[float]],
    ) -> None:
        """Create or refresh the Qdrant collection with document vectors and payloads."""
        if not documents or len(documents) != len(vectors):
            raise ValueError("Documents and vectors must be non-empty and equal length.")

        vector_size = len(vectors[0])
        if self._client.collection_exists(self._collection_name):
            info = self._client.get_collection(self._collection_name)
            existing_size = getattr(info.config.params.vectors, "size", None)
            existing_count = info.points_count or 0
            if existing_size == vector_size and existing_count == len(documents):
                return
            self._client.delete_collection(self._collection_name)

        self._client.create_collection(
            collection_name=self._collection_name,
            vectors_config=VectorParams(size=vector_size, distance=Distance.COSINE),
        )

        points = [
            PointStruct(
                id=str(uuid.uuid5(uuid.NAMESPACE_DNS, doc.doc_id)),
                vector=vec,
                payload={
                    "doc_id": doc.doc_id,
                    "filename": doc.filename,
                    "title": doc.title,
                    "content": doc.content,
                },
            )
            for doc, vec in zip(documents, vectors, strict=True)
        ]
        self._client.upsert(collection_name=self._collection_name, points=points)

    def search(self, query_vector: list[float], top_k: int = 3) -> list[RetrievalHit]:
        """Run dense cosine similarity search in Qdrant."""
        if not self._client.collection_exists(self._collection_name):
            return []

        response = self._client.query_points(
            collection_name=self._collection_name,
            query=query_vector,
            limit=top_k,
            with_payload=True,
        )
        hits: list[RetrievalHit] = []
        for point in response.points:
            payload = point.payload or {}
            hits.append(
                RetrievalHit(
                    doc_id=str(payload.get("doc_id", "")),
                    filename=str(payload.get("filename", "")),
                    title=str(payload.get("title", "")),
                    content=str(payload.get("content", "")),
                    score=round(float(point.score), 4),
                    source="dense",
                )
            )
        return hits
