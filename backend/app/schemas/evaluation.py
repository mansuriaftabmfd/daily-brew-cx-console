"""Pydantic schemas for the Phase 2/3 evaluation comparison endpoint."""

from pydantic import BaseModel


class ModelEvalSummary(BaseModel):
    """Aggregate benchmark metrics for either Baseline or Optimized Brew Buddy."""

    completed: bool
    model_label: str
    total_questions: int
    avg_input_tokens: float
    avg_output_tokens: float
    est_cost_per_1000_inr: float | None = None
    avg_latency_s: float
    good_answers: int | None = None


class EvaluationQuestionResult(BaseModel):
    """Comparison row for one evaluation question across Baseline and Optimized runs."""

    id: str
    category: str
    question: str
    expected_summary: str
    kb_sources: list[str]
    baseline_answer: str | None = None
    baseline_input_tokens: int | None = None
    baseline_output_tokens: int | None = None
    baseline_latency_s: float | None = None
    baseline_good: bool | None = None
    optimized_answer: str | None = None
    optimized_input_tokens: int | None = None
    optimized_output_tokens: int | None = None
    optimized_latency_s: float | None = None
    optimized_strategy: str | None = None
    optimized_model: str | None = None
    optimized_retrieval_mode: str | None = None
    optimized_good: bool | None = None


class EvaluationDashboardResponse(BaseModel):
    """Payload returned by GET /api/v1/evaluation."""

    baseline_completed: bool
    optimized_completed: bool
    pricing_as_of_date: str | None = None
    exchange_rate_as_of_date: str | None = None
    usd_to_inr_rate: float | None = None
    cost_formula: str
    baseline_summary: ModelEvalSummary
    optimized_summary: ModelEvalSummary
    token_reduction_pct: float | None = None
    cost_reduction_pct: float | None = None
    questions: list[EvaluationQuestionResult]
