"""Pydantic schemas for the Phase 3 optimized Brew Buddy RAG assistant."""

from pydantic import BaseModel, Field

from app.schemas.baseline import TokenUsage


class OptimizedAnswerRequest(BaseModel):
    """Request payload for the cost-optimized Brew Buddy assistant."""

    question: str = Field(..., min_length=1, max_length=2000)


class OptimizedAnswerResponse(BaseModel):
    """Response payload detailing optimizations applied, retrieved KB docs, and telemetry."""

    question: str
    answer: str
    strategy_used: str
    retrieval_mode: str
    model_used: str
    retrieved_kb_ids: list[str]
    cache_hit: bool
    latency_ms: float = Field(ge=0.0)
    token_usage: TokenUsage
