"""Canonical Phase 2 full-KB baseline matching the Daily Brew assignment starter."""

from __future__ import annotations

import glob
import json
import os
import sys
import time
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent
BACKEND_DIR = ROOT_DIR / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings
from app.integrations.groq_client import GroqConfigurationError, GroqLLMClient

SYSTEM_PROMPT = """You are Brew Buddy, the friendly assistant for Daily Brew coffee.
Answer ONLY using the knowledge base below. If the answer is not in it, say you are not sure and offer to connect the customer to the support team.
Never give medical advice.

KNOWLEDGE BASE:
{kb}
"""


def load_kb(kb_glob: str | None = None) -> str:
    """Load all Markdown KB files from kb/ while explicitly skipping directories."""
    pattern = kb_glob or str(ROOT_DIR / "kb" / "*")
    entries: list[str] = []
    for path in sorted(glob.glob(pattern)):
        if os.path.isfile(path) and path.endswith(".md"):
            with open(path, encoding="utf-8") as handle:
                entries.append(handle.read())
    return "\n".join(entries)


def _build_groq_client() -> GroqLLMClient:
    settings = get_settings()
    return GroqLLMClient(
        api_key=settings.groq_api_key,
        model=settings.groq_model,
        temperature=settings.groq_temperature,
        max_tokens=settings.groq_max_tokens,
        timeout_seconds=settings.groq_timeout_seconds,
    )


def call_llm(system: str, user: str) -> tuple[str, int, int]:
    """Adapter calling the OOP GroqLLMClient while preserving the starter tuple contract."""
    result = _build_groq_client().generate(system_prompt=system, user_prompt=user)
    return result.content, result.prompt_tokens, result.completion_tokens


def answer(question: str) -> dict[str, Any]:
    """Run the naive full-KB baseline on a single question and measure tokens/latency."""
    kb = load_kb()
    start = time.time()
    text, tok_in, tok_out = call_llm(SYSTEM_PROMPT.format(kb=kb), question)
    return {
        "question": question,
        "answer": text,
        "input_tokens": tok_in,
        "output_tokens": tok_out,
        "latency_s": round(time.time() - start, 2),
    }


def run_baseline(
    questions_path: Path | None = None,
    output_path: Path | None = None,
) -> list[dict[str, Any]]:
    """Evaluate all questions in eval/questions.txt and write results_baseline.json."""
    q_path = questions_path or (ROOT_DIR / "eval" / "questions.txt")
    out_path = output_path or (ROOT_DIR / "results_baseline.json")

    with open(q_path, encoding="utf-8") as handle:
        questions = [line.strip() for line in handle if line.strip()]

    results = [answer(question) for question in questions]
    with open(out_path, "w", encoding="utf-8") as handle:
        json.dump(results, handle, indent=2, ensure_ascii=False)

    print("done:", len(results), "questions")
    return results


if __name__ == "__main__":
    try:
        run_baseline()
    except GroqConfigurationError as exc:
        print(f"CONFIGURATION ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
