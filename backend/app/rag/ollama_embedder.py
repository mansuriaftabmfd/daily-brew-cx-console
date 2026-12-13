"""Local Ollama embedding client with automatic fallback to installed embedding models."""

import logging

import httpx

logger = logging.getLogger(__name__)

FALLBACK_EMBEDDING_MODELS = (
    "qwen3-embedding:0.6b",
    "bge-m3:latest",
    "nomic-embed-text:latest",
    "mxbai-embed-large:latest",
)


class OllamaUnavailableError(RuntimeError):
    """Raised when local Ollama or any compatible embedding model is unavailable."""


class OllamaEmbeddingClient:
    """Generates dense vector embeddings via local Ollama HTTP endpoints."""

    def __init__(
        self,
        base_url: str = "http://127.0.0.1:11434",
        model: str = "qwen3-embedding:0.6b",
        timeout_seconds: float = 45.0,
    ) -> None:
        self._base_url = base_url.rstrip("/")
        self._model = model
        self._timeout_seconds = timeout_seconds
        self._resolved_model: str | None = None

    @property
    def model(self) -> str:
        """Return active Ollama embedding model name."""
        return self._resolved_model or self._model

    def _resolve_available_model(self, client: httpx.Client) -> str:
        """Return configured model if installed, otherwise fall back to an available local embedder."""
        if self._resolved_model is not None:
            return self._resolved_model

        try:
            tags_resp = client.get(f"{self._base_url}/api/tags")
            tags_resp.raise_for_status()
            installed = {
                str(item.get("name", ""))
                for item in tags_resp.json().get("models", [])
                if isinstance(item, dict)
            }
        except httpx.HTTPError as exc:
            raise OllamaUnavailableError(
                f"Local Ollama is not reachable at {self._base_url}: {exc}"
            ) from exc

        if self._model in installed:
            self._resolved_model = self._model
            return self._resolved_model

        for candidate in FALLBACK_EMBEDDING_MODELS:
            if candidate in installed:
                logger.info(
                    "Configured Ollama embedding model '%s' not found; using installed '%s'.",
                    self._model,
                    candidate,
                )
                self._resolved_model = candidate
                return candidate

        raise OllamaUnavailableError(
            f"Neither '{self._model}' nor any fallback embedding model is installed in Ollama."
        )

    def embed_texts(self, texts: list[str]) -> list[list[float]]:
        """Embed a batch of texts using Ollama /api/embed (or /api/embeddings fallback)."""
        if not texts:
            return []

        try:
            with httpx.Client(timeout=self._timeout_seconds) as client:
                active_model = self._resolve_available_model(client)
                response = client.post(
                    f"{self._base_url}/api/embed",
                    json={"model": active_model, "input": texts},
                )
                if response.status_code == 404:
                    return self._embed_legacy(client, active_model, texts)
                response.raise_for_status()
                payload = response.json()
                embeddings = payload.get("embeddings")
                if not isinstance(embeddings, list) or len(embeddings) != len(texts):
                    raise OllamaUnavailableError("Unexpected response from Ollama /api/embed.")
                return [[float(val) for val in vec] for vec in embeddings]
        except httpx.HTTPError as exc:
            raise OllamaUnavailableError(
                f"Ollama embedding request failed ({self.model}): {exc}"
            ) from exc

    def embed_query(self, text: str) -> list[float]:
        """Embed a single query string."""
        vectors = self.embed_texts([text])
        if not vectors:
            raise OllamaUnavailableError("Empty embedding returned by Ollama.")
        return vectors[0]

    def _embed_legacy(
        self,
        client: httpx.Client,
        active_model: str,
        texts: list[str],
    ) -> list[list[float]]:
        vectors: list[list[float]] = []
        for item in texts:
            resp = client.post(
                f"{self._base_url}/api/embeddings",
                json={"model": active_model, "prompt": item},
            )
            resp.raise_for_status()
            vec = resp.json().get("embedding")
            if not isinstance(vec, list):
                raise OllamaUnavailableError("Unexpected response from Ollama /api/embeddings.")
            vectors.append([float(val) for val in vec])
        return vectors
