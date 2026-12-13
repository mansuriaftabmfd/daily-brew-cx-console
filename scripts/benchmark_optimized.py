"""Benchmark runner for the optimized Brew Buddy pipeline and Baseline vs Optimized comparison."""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT_DIR / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.api.v1.endpoints.assistant import get_optimized_assistant_service
from app.core.config import get_settings
from app.integrations.groq_client import GroqConfigurationError


def run_optimized_benchmark() -> list[dict[str, object]]:
    """Run all 15 questions through OptimizedBrewBuddyService and save results."""
    settings = get_settings()
    questions_path = settings.eval_dir / "questions.txt"
    questions = [
        line.strip()
        for line in questions_path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]

    service = get_optimized_assistant_service()
    results: list[dict[str, object]] = []

    for idx, question in enumerate(questions, start=1):
        print(f"[{idx}/{len(questions)}] Optimized: {question[:65]}...")
        res = service.answer_question(question)
        results.append(
            {
                "question": res.question,
                "answer": res.answer,
                "input_tokens": res.token_usage.prompt_tokens,
                "output_tokens": res.token_usage.completion_tokens,
                "latency_s": round(res.latency_ms / 1000.0, 2),
                "strategy_used": res.strategy_used,
                "retrieval_mode": res.retrieval_mode,
                "model_used": res.model_used,
                "retrieved_kb_ids": res.retrieved_kb_ids,
            }
        )

    out_path = ROOT_DIR / "results_optimized.json"
    out_path.write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Saved {out_path}")

    baseline_path = ROOT_DIR / "results_baseline.json"
    if baseline_path.exists():
        _write_comparison_report(
            baseline=json.loads(baseline_path.read_text(encoding="utf-8")),
            optimized=results,
            report_path=settings.eval_dir / "comparison_report.md",
        )
    return results


def _write_comparison_report(
    *,
    baseline: list[dict[str, object]],
    optimized: list[dict[str, object]],
    report_path: Path,
) -> None:
    def avg(items: list[dict[str, object]], key: str) -> float:
        return round(sum(float(item[key]) for item in items) / len(items), 2) if items else 0.0

    b_in, b_out, b_lat = avg(baseline, "input_tokens"), avg(baseline, "output_tokens"), avg(baseline, "latency_s")
    o_in, o_out, o_lat = avg(optimized, "input_tokens"), avg(optimized, "output_tokens"), avg(optimized, "latency_s")
    token_reduction_pct = round(((b_in - o_in) / b_in) * 100.0, 1) if b_in else 0.0

    lines = [
        "# Part B Comparison: Baseline vs Optimized Brew Buddy",
        "",
        "| Version | Avg input tokens | Avg output tokens | Avg latency (s) | Input token reduction |",
        "| :--- | ---: | ---: | ---: | ---: |",
        f"| Baseline (Full KB) | {b_in} | {b_out} | {b_lat} | — |",
        f"| Optimized (Hybrid RAG + Routing + Skip-LLM) | {o_in} | {o_out} | {o_lat} | {token_reduction_pct}% |",
    ]
    report_path.write_text("\n".join(lines), encoding="utf-8")
    print(f"Saved {report_path}")


if __name__ == "__main__":
    try:
        run_optimized_benchmark()
    except GroqConfigurationError as exc:
        print(f"CONFIGURATION ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
