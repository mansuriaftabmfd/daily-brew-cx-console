"""Pydantic schemas for Phase 2 baseline Q&A, cost estimation, and evaluation."""

from datetime import datetime

from pydantic import BaseModel, Field


class TokenUsage(BaseModel):
    """Token counts returned by the Groq chat completion API."""

    prompt_tokens: int = Field(ge=0)
    completion_tokens: int = Field(ge=0)
    total_tokens: int = Field(ge=0)


class BaselineAnswerRequest(BaseModel):
    """Request payload for asking the full-KB baseline assistant."""

    question: str = Field(..., min_length=1, max_length=2000)


class BaselineAnswerResponse(BaseModel):
    """Response payload from the full-KB baseline Q&A service."""

    question: str
    answer: str
    model: str
    kb_document_count: int = Field(ge=1)
    latency_ms: float = Field(ge=0.0)
    token_usage: TokenUsage


class CostEstimate(BaseModel):
    """Configurable per-1,000-question cost estimate derived from token averages."""

    model_id: str
    avg_input_tokens: float = Field(ge=0.0)
    avg_output_tokens: float = Field(ge=0.0)
    input_price_per_million_usd: float = Field(ge=0.0)
    output_price_per_million_usd: float = Field(ge=0.0)
    usd_to_inr_rate: float = Field(gt=0.0)
    pricing_as_of_date: str
    exchange_rate_as_of_date: str
    estimated_cost_per_1000_usd: float = Field(ge=0.0)
    estimated_cost_per_1000_inr: float = Field(ge=0.0)
    formula: str


class EvaluationQuestion(BaseModel):
    """Single evaluation test case from eval/questions.json."""

    id: str
    category: str
    question: str
    expected_behavior: str
    ground_truth_kb_files: list[str]


class EvaluationResultItem(BaseModel):
    """Actual baseline execution result for one evaluation question."""

    id: str
    category: str
    question: str
    expected_behavior: str
    ground_truth_kb_files: list[str]
    answer: str
    model: str
    latency_ms: float
    token_usage: TokenUsage


class BaselineEvaluationSummary(BaseModel):
    """Aggregate report for a full Phase 2 baseline evaluation run."""

    run_timestamp: datetime
    model: str
    kb_document_count: int
    total_questions: int
    total_prompt_tokens: int
    total_completion_tokens: int
    total_tokens: int
    avg_prompt_tokens: float
    avg_output_tokens: float
    avg_tokens_per_question: float
    avg_latency_ms: float
    min_latency_ms: float
    max_latency_ms: float
    cost_estimate: CostEstimate | None = None
    results: list[EvaluationResultItem]
