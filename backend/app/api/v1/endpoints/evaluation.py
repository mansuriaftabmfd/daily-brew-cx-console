"""API endpoint serving real Phase 2/3 evaluation results and comparisons."""

import json
from pathlib import Path
from typing import Annotated, Any

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.schemas.evaluation import (
    EvaluationDashboardResponse,
    EvaluationQuestionResult,
    ModelEvalSummary,
)
from app.services.cost_calculator import COST_FORMULA_DESCRIPTION

router = APIRouter(prefix="/evaluation", tags=["evaluation"])


def _load_json_if_exists(path: Path) -> Any:
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def _compute_cost_per_1000_inr(
    rows: list[dict[str, Any]],
    default_model: str,
    pricing_cfg: dict[str, Any] | None,
) -> float | None:
    if not rows or not pricing_cfg:
        return None
    models_map = pricing_cfg.get("models_usd_per_million_tokens", {})
    fx_rate = pricing_cfg.get("usd_to_inr_rate")
    if not isinstance(fx_rate, (int, float)) or fx_rate <= 0:
        return None

    total_usd = 0.0
    for row in rows:
        model_id = str(row.get("model_used") or default_model)
        if model_id == "none":
            continue
        rates = models_map.get(model_id)
        if not isinstance(rates, dict):
            return None
        in_price = float(rates.get("input", 0.0))
        out_price = float(rates.get("output", 0.0))
        in_tok = float(row.get("input_tokens", 0))
        out_tok = float(row.get("output_tokens", 0))
        total_usd += (in_tok * in_price + out_tok * out_price) / 1_000_000.0

    cost_per_1000_usd = (1000.0 / len(rows)) * total_usd
    return round(cost_per_1000_usd * float(fx_rate), 4)


@router.get(
    "",
    response_model=EvaluationDashboardResponse,
    summary="Get Baseline vs Optimized Brew Buddy evaluation metrics and answers",
)
def get_evaluation_dashboard(
    settings: Annotated[Settings, Depends(get_settings)],
) -> EvaluationDashboardResponse:
    """Return actual evaluation files when present, or explicit pending flags."""
    root_dir = settings.eval_dir.parent
    questions_raw = _load_json_if_exists(settings.eval_dir / "questions.json") or []
    baseline_rows = _load_json_if_exists(root_dir / "results_baseline.json")
    optimized_rows = _load_json_if_exists(root_dir / "results_optimized.json")
    pricing_cfg = _load_json_if_exists(settings.eval_dir / "pricing_config.json")
    grades_raw = _load_json_if_exists(settings.eval_dir / "evaluation_grades.json") or {}

    baseline_completed = isinstance(baseline_rows, list) and len(baseline_rows) > 0
    optimized_completed = isinstance(optimized_rows, list) and len(optimized_rows) > 0

    def summarize(
        rows: list[dict[str, Any]] | None,
        label: str,
        default_model: str,
        grade_key: str,
    ) -> ModelEvalSummary:
        if not rows:
            return ModelEvalSummary(
                completed=False,
                model_label=label,
                total_questions=len(questions_raw),
                avg_input_tokens=0.0,
                avg_output_tokens=0.0,
                est_cost_per_1000_inr=None,
                avg_latency_s=0.0,
                good_answers=None,
            )
        n = len(rows)
        avg_in = round(sum(float(r.get("input_tokens", 0)) for r in rows) / n, 2)
        avg_out = round(sum(float(r.get("output_tokens", 0)) for r in rows) / n, 2)
        avg_lat = round(sum(float(r.get("latency_s", 0)) for r in rows) / n, 2)
        est_cost = _compute_cost_per_1000_inr(rows, default_model, pricing_cfg)
        good_count: int | None = None
        if grades_raw:
            vals = [
                grades_raw[q["id"]].get(grade_key)
                for q in questions_raw
                if q["id"] in grades_raw
            ]
            if vals and all(isinstance(v, bool) for v in vals):
                good_count = sum(1 for v in vals if v)
        return ModelEvalSummary(
            completed=True,
            model_label=label,
            total_questions=n,
            avg_input_tokens=avg_in,
            avg_output_tokens=avg_out,
            est_cost_per_1000_inr=est_cost,
            avg_latency_s=avg_lat,
            good_answers=good_count,
        )

    baseline_summary = summarize(
        baseline_rows,
        f"Full-KB Baseline ({settings.groq_model})",
        settings.groq_model,
        "baseline_good",
    )
    optimized_summary = summarize(
        optimized_rows,
        f"Optimized Brew Buddy ({settings.groq_fast_model} / {settings.groq_model})",
        settings.groq_fast_model,
        "optimized_good",
    )

    token_reduction_pct: float | None = None
    cost_reduction_pct: float | None = None
    if baseline_summary.completed and optimized_summary.completed:
        if baseline_summary.avg_input_tokens > 0:
            token_reduction_pct = round(
                (
                    (baseline_summary.avg_input_tokens - optimized_summary.avg_input_tokens)
                    / baseline_summary.avg_input_tokens
                )
                * 100.0,
                1,
            )
        if (
            baseline_summary.est_cost_per_1000_inr
            and optimized_summary.est_cost_per_1000_inr is not None
            and baseline_summary.est_cost_per_1000_inr > 0
        ):
            cost_reduction_pct = round(
                (
                    (
                        baseline_summary.est_cost_per_1000_inr
                        - optimized_summary.est_cost_per_1000_inr
                    )
                    / baseline_summary.est_cost_per_1000_inr
                )
                * 100.0,
                1,
            )

    baseline_by_q = {
        str(r.get("question", "")): r for r in (baseline_rows or [])
    }
    optimized_by_q = {
        str(r.get("question", "")): r for r in (optimized_rows or [])
    }

    question_results: list[EvaluationQuestionResult] = []
    for item in questions_raw:
        qid = str(item["id"])
        qtext = str(item["question"])
        b_row = baseline_by_q.get(qtext, {})
        o_row = optimized_by_q.get(qtext, {})
        g_row = grades_raw.get(qid, {})

        question_results.append(
            EvaluationQuestionResult(
                id=qid,
                category=str(item["category"]),
                question=qtext,
                expected_summary=str(item["expected_behavior"]),
                kb_sources=list(item.get("ground_truth_kb_files", [])),
                baseline_answer=b_row.get("answer"),
                baseline_input_tokens=b_row.get("input_tokens"),
                baseline_output_tokens=b_row.get("output_tokens"),
                baseline_latency_s=b_row.get("latency_s"),
                baseline_good=g_row.get("baseline_good"),
                optimized_answer=o_row.get("answer"),
                optimized_input_tokens=o_row.get("input_tokens"),
                optimized_output_tokens=o_row.get("output_tokens"),
                optimized_latency_s=o_row.get("latency_s"),
                optimized_strategy=o_row.get("strategy_used"),
                optimized_model=o_row.get("model_used"),
                optimized_retrieval_mode=o_row.get("retrieval_mode"),
                optimized_good=g_row.get("optimized_good"),
            )
        )

    return EvaluationDashboardResponse(
        baseline_completed=baseline_completed,
        optimized_completed=optimized_completed,
        pricing_as_of_date=(
            pricing_cfg.get("pricing_as_of_date") if pricing_cfg else None
        ),
        exchange_rate_as_of_date=(
            pricing_cfg.get("exchange_rate_as_of_date") if pricing_cfg else None
        ),
        usd_to_inr_rate=(
            pricing_cfg.get("usd_to_inr_rate") if pricing_cfg else None
        ),
        cost_formula=COST_FORMULA_DESCRIPTION,
        baseline_summary=baseline_summary,
        optimized_summary=optimized_summary,
        token_reduction_pct=token_reduction_pct,
        cost_reduction_pct=cost_reduction_pct,
        questions=question_results,
    )
