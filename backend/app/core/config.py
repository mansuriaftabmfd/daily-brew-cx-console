"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import Any

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BACKEND_DIR.parent


class Settings(BaseSettings):
    """Centralized backend settings for Daily Brew CX Console."""

    app_name: str = "Daily Brew CX Console API"
    app_version: str = "0.1.0"
    environment: str = "development"
    log_level: str = "INFO"
    api_v1_prefix: str = "/api/v1"
    cors_origins: list[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
    ]
    groq_api_key: str | None = None
    groq_model: str = "llama-3.3-70b-versatile"
    groq_fast_model: str = "llama-3.1-8b-instant"
    groq_temperature: float = 0.2
    groq_max_tokens: int = 1024
    groq_timeout_seconds: float = 30.0
    llm_input_price_per_million_usd: float | None = None
    llm_output_price_per_million_usd: float | None = None
    usd_to_inr_rate: float | None = None
    pricing_as_of_date: str | None = None
    exchange_rate_as_of_date: str | None = None
    database_url: str = f"sqlite:///{(ROOT_DIR / 'data' / 'daily_brew.db').as_posix()}"
    ollama_base_url: str = "http://127.0.0.1:11434"
    ollama_embedding_model: str = "qwen3-embedding:0.6b"
    qdrant_path: Path = ROOT_DIR / "data" / "qdrant"
    qdrant_collection_name: str = "daily_brew_kb"
    rag_top_k: int = 3
    data_dir: Path = ROOT_DIR / "data"
    kb_dir: Path = ROOT_DIR / "kb"
    eval_dir: Path = ROOT_DIR / "eval"

    model_config = SettingsConfigDict(
        env_file=(ROOT_DIR / ".env", BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator(
        "llm_input_price_per_million_usd",
        "llm_output_price_per_million_usd",
        "usd_to_inr_rate",
        mode="before",
    )
    @classmethod
    def parse_optional_float(cls, value: Any) -> Any:
        """Treat blank environment strings as None for optional float settings."""
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @field_validator("pricing_as_of_date", "exchange_rate_as_of_date", mode="before")
    @classmethod
    def parse_optional_str(cls, value: Any) -> Any:
        """Treat blank environment strings as None for optional date strings."""
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: Any) -> Any:
        """Allow comma-separated CORS origins in environment variables."""
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()
