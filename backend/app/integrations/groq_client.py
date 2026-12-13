"""OOP wrapper around the official Groq Python SDK."""

import logging
import time
from dataclasses import dataclass

from groq import APIError, APITimeoutError, AuthenticationError, Groq, RateLimitError

logger = logging.getLogger(__name__)


class GroqConfigurationError(RuntimeError):
    """Raised when required Groq credentials are missing or invalid."""


class GroqServiceError(RuntimeError):
    """Raised when a Groq API call fails."""


@dataclass(frozen=True)
class LLMGenerationResult:
    """Structured output returned by GroqLLMClient.generate()."""

    content: str
    model: str
    prompt_tokens: int
    completion_tokens: int
    total_tokens: int
    latency_ms: float


class GroqLLMClient:
    """Encapsulates Groq chat completion calls, timing, and error handling."""

    def __init__(
        self,
        api_key: str | None,
        model: str,
        temperature: float = 0.2,
        max_tokens: int = 512,
        timeout_seconds: float = 30.0,
    ) -> None:
        self._api_key = api_key.strip() if api_key else ""
        self._model = model
        self._temperature = temperature
        self._max_tokens = max_tokens
        self._timeout_seconds = timeout_seconds
        self._client: Groq | None = None

    @property
    def model(self) -> str:
        """Return the configured Groq model identifier."""
        return self._model

    def _get_client(self) -> Groq:
        if not self._api_key:
            raise GroqConfigurationError(
                "GROQ_API_KEY is not configured. Set it locally in backend/.env."
            )
        if self._client is None:
            self._client = Groq(api_key=self._api_key, timeout=self._timeout_seconds)
        return self._client

    def generate(
        self,
        system_prompt: str,
        user_prompt: str,
        model_override: str | None = None,
    ) -> LLMGenerationResult:
        """Send a chat completion request to Groq and measure latency and tokens."""
        client = self._get_client()
        target_model = (model_override or self._model).strip()
        start_time = time.perf_counter()

        try:
            response = client.chat.completions.create(
                model=target_model,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=self._temperature,
                max_tokens=self._max_tokens,
            )
        except AuthenticationError as exc:
            raise GroqConfigurationError(
                "Groq API authentication failed. Verify GROQ_API_KEY in backend/.env."
            ) from exc
        except (RateLimitError, APITimeoutError, APIError) as exc:
            raise GroqServiceError(f"Groq API request failed: {exc}") from exc

        latency_ms = round((time.perf_counter() - start_time) * 1000.0, 2)
        message_content = (
            response.choices[0].message.content or "" if response.choices else ""
        ).strip()
        usage = response.usage
        prompt_tokens = int(usage.prompt_tokens) if usage and usage.prompt_tokens else 0
        completion_tokens = (
            int(usage.completion_tokens) if usage and usage.completion_tokens else 0
        )
        total_tokens = int(usage.total_tokens) if usage and usage.total_tokens else 0

        logger.info(
            "Groq completion finished | model=%s | prompt_tokens=%d | completion_tokens=%d | latency_ms=%.2f",
            target_model,
            prompt_tokens,
            completion_tokens,
            latency_ms,
        )

        return LLMGenerationResult(
            content=message_content,
            model=response.model or target_model,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            total_tokens=total_tokens,
            latency_ms=latency_ms,
        )
