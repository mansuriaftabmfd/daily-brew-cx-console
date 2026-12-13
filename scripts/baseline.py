"""Extended reporting wrapper around the canonical root baseline.py."""

from __future__ import annotations

import json
import sys
from datetime import UTC, datetime
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT_DIR / "backend"
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import baseline as canonical_baseline

from app.core.config import get_settings
from app.integrations.groq_client import GroqConfigurationError
from app.repositories.kb_repository import KnowledgeBaseRepository
from app.schemas.baseline import (
    BaselineEvaluationSummary,
    CostEstimate,
    EvaluationQuestion,
    EvaluationResultItem,
    TokenUsage,
)
from app.services.cost_calculator import CostCalculator


def load_evaluation_questions(
    questions_txt_path: Path,
    questions_json_path: Path,
) -> list[EvaluationQuestion]:
    """Read eval/questions.txt as canonical input and enrich metadata from questions.json."""
    txt_questions = [
        line.strip()
        for line in questions_txt_path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    json_items = [
        EvaluationQuestion.model_validate(item)
        for item in json.loads(questions_json_path.read_text(encoding="utf-8"))
    ]
    if [item.question for item in json_items] != txt_questions:
        raise ValueError("eval/questions.txt and eval/questions.json are out of sync.")
    return json_items


def build_cost_estimate_from_settings(
    *,
    model_id: str,
    avg_input_tokens: float,
    avg_output_tokens: float,
) -> CostEstimate | None:
    """Calculate INR/USD cost per 1,000 questions from env overrides or eval/pricing_config.json."""
    settings = get_settings()
    in_price = settings.llm_input_price_per_million_usd
    out_price = settings.llm_output_price_per_million_usd
    fx_rate = settings.usd_to_inr_rate
    pricing_date = settings.pricing_as_of_date
    fx_date = settings.exchange_rate_as_of_date

    pricing_file = settings.eval_dir / "pricing_config.json"
    if (
        any(v is None for v in (in_price, out_price, fx_rate, pricing_date, fx_date))
        and pricing_file.exists()
    ):
        cfg = json.loads(pricing_file.read_text(encoding="utf-8"))
        model_rates = cfg.get("models_usd_per_million_tokens", {}).get(model_id)
        if isinstance(model_rates, dict):
            in_price = in_price if in_price is not None else float(model_rates["input"])
            out_price = out_price if out_price is not None else float(model_rates["output"])
            fx_rate = fx_rate if fx_rate is not None else float(cfg["usd_to_inr_rate"])
            pricing_date = pricing_date or str(cfg["pricing_as_of_date"])
            fx_date = fx_date or str(cfg["exchange_rate_as_of_date"])

    if any(v is None for v in (in_price, out_price, fx_rate, pricing_date, fx_date)):
        return None

    return CostCalculator.calculate_per_1000_questions(
        model_id=model_id,
        avg_input_tokens=avg_input_tokens,
        avg_output_tokens=avg_output_tokens,
        input_price_per_million_usd=float(in_price or 0.0),
        output_price_per_million_usd=float(out_price or 0.0),
        usd_to_inr_rate=float(fx_rate or 1.0),
        pricing_as_of_date=str(pricing_date or ""),
        exchange_rate_as_of_date=str(fx_date or ""),
    )


def render_markdown_report(summary: BaselineEvaluationSummary) -> str:
    """Format an actual baseline evaluation summary into a Markdown report."""
    cost_line = (
        f"₹{summary.cost_estimate.estimated_cost_per_1000_inr:.4f} "
        f"(${summary.cost_estimate.estimated_cost_per_1000_usd:.6f}; "
        f"pricing date `{summary.cost_estimate.pricing_as_of_date}`, "
        f"FX date `{summary.cost_estimate.exchange_rate_as_of_date}`)"
        if summary.cost_estimate
        else "Not configured (set pricing and USD_TO_INR_RATE in backend/.env)"
    )

    lines = [
        "# Daily Brew CX Console — Phase 2 Baseline Evaluation Report",
        "",
        f"- **Run Timestamp (UTC):** `{summary.run_timestamp.isoformat()}`",
        f"- **Model:** `{summary.model}`",
        f"- **KB Documents Loaded (Full-KB Context):** `{summary.kb_document_count}`",
        f"- **Questions Evaluated:** `{summary.total_questions}`",
        f"- **Avg Input Tokens:** `{summary.avg_prompt_tokens:.2f}`",
        f"- **Avg Output Tokens:** `{summary.avg_output_tokens:.2f}`",
        f"- **Est. Cost per 1,000 Questions:** {cost_line}",
        f"- **Average Latency (ms):** `{summary.avg_latency_ms:.2f}`",
        "",
        "## Telemetry Summary",
        "",
        "| ID | Category | Input Tokens | Output Tokens | Total Tokens | Latency (ms) |",
        "| :--- | :--- | ---: | ---: | ---: | ---: |",
    ]

    for item in summary.results:
        lines.append(
            f"| {item.id} | {item.category} | {item.token_usage.prompt_tokens} | "
            f"{item.token_usage.completion_tokens} | {item.token_usage.total_tokens} | "
            f"{item.latency_ms:.2f} |"
        )

    lines.extend(["", "## Detailed Question & Actual Model Responses", ""])
    for item in summary.results:
        lines.extend(
            [
                f"### {item.id} ({item.category})",
                f"- **Question:** {item.question}",
                f"- **Expected Behavior:** {item.expected_behavior}",
                (
                    f"- **Tokens:** input={item.token_usage.prompt_tokens}, "
                    f"output={item.token_usage.completion_tokens}, "
                    f"total={item.token_usage.total_tokens}"
                ),
                f"- **Latency:** `{item.latency_ms:.2f} ms`",
                "",
                "**Actual Brew Buddy Answer:**",
                "",
                item.answer,
                "",
            ]
        )

    return "\n".join(lines)


def run_baseline_evaluation() -> BaselineEvaluationSummary:
    """Invoke canonical root baseline.answer() on eval/questions.txt and save reports."""
    settings = get_settings()
    questions = load_evaluation_questions(
        settings.eval_dir / "questions.txt",
        settings.eval_dir / "questions.json",
    )
    kb_doc_count = len(KnowledgeBaseRepository(kb_dir=settings.kb_dir).load_all())

    canonical_results: list[dict[str, object]] = []
    results: list[EvaluationResultItem] = []

    for idx, item in enumerate(questions, start=1):
        print(f"[{idx}/{len(questions)}] Running {item.id} ({item.category})...")
        raw = canonical_baseline.answer(item.question)
        canonical_results.append(raw)

        prompt_tokens = int(raw["input_tokens"])
        completion_tokens = int(raw["output_tokens"])
        latency_ms = round(float(raw["latency_s"]) * 1000.0, 2)

        results.append(
            EvaluationResultItem(
                id=item.id,
                category=item.category,
                question=item.question,
                expected_behavior=item.expected_behavior,
                ground_truth_kb_files=item.ground_truth_kb_files,
                answer=str(raw["answer"]),
                model=settings.groq_model,
                latency_ms=latency_ms,
                token_usage=TokenUsage(
                    prompt_tokens=prompt_tokens,
                    completion_tokens=completion_tokens,
                    total_tokens=prompt_tokens + completion_tokens,
                ),
            )
        )

    canonical_path = ROOT_DIR / "results_baseline.json"
    canonical_path.write_text(
        json.dumps(canonical_results, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    count = len(results)
    total_prompt = sum(r.token_usage.prompt_tokens for r in results)
    total_completion = sum(r.token_usage.completion_tokens for r in results)
    total_tokens = sum(r.token_usage.total_tokens for r in results)
    latencies = [r.latency_ms for r in results]

    avg_prompt = round(total_prompt / count, 2) if count else 0.0
    avg_output = round(total_completion / count, 2) if count else 0.0

    summary = BaselineEvaluationSummary(
        run_timestamp=datetime.now(UTC),
        model=settings.groq_model,
        kb_document_count=kb_doc_count,
        total_questions=count,
        total_prompt_tokens=total_prompt,
        total_completion_tokens=total_completion,
        total_tokens=total_tokens,
        avg_prompt_tokens=avg_prompt,
        avg_output_tokens=avg_output,
        avg_tokens_per_question=round(total_tokens / count, 2) if count else 0.0,
        avg_latency_ms=round(sum(latencies) / len(latencies), 2) if latencies else 0.0,
        min_latency_ms=min(latencies) if latencies else 0.0,
        max_latency_ms=max(latencies) if latencies else 0.0,
        cost_estimate=build_cost_estimate_from_settings(
            model_id=settings.groq_model,
            avg_input_tokens=avg_prompt,
            avg_output_tokens=avg_output,
        ),
        results=results,
    )

    (settings.eval_dir / "baseline_results.json").write_text(
        summary.model_dump_json(indent=2),
        encoding="utf-8",
    )
    (settings.eval_dir / "baseline_report.md").write_text(
        render_markdown_report(summary),
        encoding="utf-8",
    )
    return summary


if __name__ == "__main__":
    try:
        run_baseline_evaluation()
    except GroqConfigurationError as exc:
        print(f"CONFIGURATION ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
