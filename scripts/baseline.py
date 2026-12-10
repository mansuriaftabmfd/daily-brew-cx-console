"""Phase 2 Full-KB Baseline Evaluator for Daily Brew CX Console.

Note: No original company `baseline.py` was present in the repository at the time
of implementation, so this script lives in `scripts/baseline.py` (preserving root
`baseline.py` should an external starter file be added later) and implements the
full-KB context-stuffing baseline using the backend OOP classes.
"""

from __future__ import annotations

import json
import sys
from datetime import UTC, datetime
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT_DIR / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings
from app.integrations.groq_client import GroqConfigurationError, GroqLLMClient
from app.repositories.kb_repository import KnowledgeBaseRepository
from app.schemas.baseline import (
    BaselineEvaluationSummary,
    EvaluationQuestion,
    EvaluationResultItem,
)
from app.services.baseline_service import BaselineQAService


def load_evaluation_questions(questions_path: Path) -> list[EvaluationQuestion]:
    """Load and validate evaluation questions from JSON."""
    raw_items = json.loads(questions_path.read_text(encoding="utf-8"))
    return [EvaluationQuestion.model_validate(item) for item in raw_items]


def render_markdown_report(summary: BaselineEvaluationSummary) -> str:
    """Format an actual baseline evaluation summary into a Markdown report."""
    lines = [
        "# Daily Brew CX Console — Phase 2 Baseline Evaluation Report",
        "",
        f"- **Run Timestamp (UTC):** `{summary.run_timestamp.isoformat()}`",
        f"- **Model:** `{summary.model}`",
        f"- **KB Documents Loaded (Full-KB Context):** `{summary.kb_document_count}`",
        f"- **Questions Evaluated:** `{summary.total_questions}`",
        f"- **Total Prompt Tokens:** `{summary.total_prompt_tokens}`",
        f"- **Total Completion Tokens:** `{summary.total_completion_tokens}`",
        f"- **Total Tokens:** `{summary.total_tokens}`",
        f"- **Average Tokens / Question:** `{summary.avg_tokens_per_question:.2f}`",
        f"- **Average Latency (ms):** `{summary.avg_latency_ms:.2f}`",
        f"- **Min / Max Latency (ms):** `{summary.min_latency_ms:.2f}` / `{summary.max_latency_ms:.2f}`",
        "",
        "## Telemetry Summary",
        "",
        "| ID | Category | Prompt Tokens | Completion Tokens | Total Tokens | Latency (ms) |",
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
                    f"- **Tokens:** prompt={item.token_usage.prompt_tokens}, "
                    f"completion={item.token_usage.completion_tokens}, "
                    f"total={item.token_usage.total_tokens}"
                ),
                f"- **Latency:** `{item.latency_ms:.2f} ms`",
                "",
                "**Actual Groq Answer:**",
                "",
                item.answer,
                "",
            ]
        )

    return "\n".join(lines)


def run_baseline_evaluation() -> BaselineEvaluationSummary:
    """Execute all 15 questions against the live Groq API and save telemetry."""
    settings = get_settings()
    questions_path = settings.eval_dir / "questions.json"
    questions = load_evaluation_questions(questions_path)

    kb_repo = KnowledgeBaseRepository(kb_dir=settings.kb_dir)
    llm_client = GroqLLMClient(
        api_key=settings.groq_api_key,
        model=settings.groq_model,
        temperature=settings.groq_temperature,
        max_tokens=settings.groq_max_tokens,
        timeout_seconds=settings.groq_timeout_seconds,
    )
    service = BaselineQAService(kb_repository=kb_repo, llm_client=llm_client)

    results: list[EvaluationResultItem] = []
    kb_doc_count = 0

    for idx, item in enumerate(questions, start=1):
        print(f"[{idx}/{len(questions)}] Running {item.id} ({item.category})...")
        response = service.answer_question(item.question)
        kb_doc_count = response.kb_document_count
        results.append(
            EvaluationResultItem(
                id=item.id,
                category=item.category,
                question=item.question,
                expected_behavior=item.expected_behavior,
                ground_truth_kb_files=item.ground_truth_kb_files,
                answer=response.answer,
                model=response.model,
                latency_ms=response.latency_ms,
                token_usage=response.token_usage,
            )
        )
        print(
            f"    -> tokens={response.token_usage.total_tokens} "
            f"(prompt={response.token_usage.prompt_tokens}, "
            f"completion={response.token_usage.completion_tokens}), "
            f"latency={response.latency_ms:.2f}ms"
        )

    total_prompt = sum(r.token_usage.prompt_tokens for r in results)
    total_completion = sum(r.token_usage.completion_tokens for r in results)
    total_tokens = sum(r.token_usage.total_tokens for r in results)
    latencies = [r.latency_ms for r in results]

    summary = BaselineEvaluationSummary(
        run_timestamp=datetime.now(UTC),
        model=results[0].model if results else settings.groq_model,
        kb_document_count=kb_doc_count,
        total_questions=len(results),
        total_prompt_tokens=total_prompt,
        total_completion_tokens=total_completion,
        total_tokens=total_tokens,
        avg_tokens_per_question=round(total_tokens / len(results), 2) if results else 0.0,
        avg_latency_ms=round(sum(latencies) / len(latencies), 2) if latencies else 0.0,
        min_latency_ms=min(latencies) if latencies else 0.0,
        max_latency_ms=max(latencies) if latencies else 0.0,
        results=results,
    )

    json_output_path = settings.eval_dir / "baseline_results.json"
    md_output_path = settings.eval_dir / "baseline_report.md"

    json_output_path.write_text(summary.model_dump_json(indent=2), encoding="utf-8")
    md_output_path.write_text(render_markdown_report(summary), encoding="utf-8")

    print(f"\nSaved JSON results: {json_output_path}")
    print(f"Saved Markdown report: {md_output_path}")
    return summary


if __name__ == "__main__":
    try:
        run_baseline_evaluation()
    except GroqConfigurationError as exc:
        print(f"CONFIGURATION ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
