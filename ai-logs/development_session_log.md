# AI Development Session Log — Daily Brew CX Console

This log records the key prompts, architectural decisions, verification runs, and AI errors caught across our development phases (secrets excluded).

---

## Phase 1: Foundation & Full-Stack Connectivity
- **Goal:** Establish Next.js App Router + TypeScript + Tailwind CSS v4 frontend and FastAPI + Pydantic backend with `/api/v1/health` and CORS.
- **Checks Verified:** `pytest` (4/4), `ruff check`, `tsc --noEmit`, `eslint .`, `next build`, and live `127.0.0.1:8000` <-> `127.0.0.1:3000` probing.
- **Mistake Caught #1:** After running `next build`, `npm run lint` failed with 3,628 errors because `frontend/eslint.config.mjs` did not ignore `.next/**`. Fixed by adding `ignores: [".next/**", "out/**", "node_modules/**", "next-env.d.ts"]` and naming `eslintConfig`.

---

## Phase 2: Knowledge Base, Canonical Baseline & Assignment Alignment
- **Goal:** Align `kb/`, `baseline.py`, and `eval/` strictly with `Tech Intern: Take-home Assignment` PDF.
- **Mistake Caught #2:** Early KB files (`kb/01`–`kb/05` & `kb/12`) used draft numbers before comparing against the company PDF's `kb-001`–`kb-005`. Replaced `kb/01`–`kb/05` with exact PDF facts (`2–6°C`, `7 days`, `4 weeks`, `1:8 / 12–16h`, `food not medicine`, `1–2d ship / 3–7d delivery`, `150 mg / 60 mg` caffeine), fixed `kb/12`, added root `baseline.py`, `eval/questions.txt`, and `CostCalculator`.
- **Mistake Caught #3:** IDE static type checker (`Pyrefly`) reported 5 `missing-import` errors in `baseline.py` and `scripts/baseline.py` because it looked at root `.venv` instead of `backend/.venv` and didn't know `backend/` was on `sys.path`. Fixed with `pyrefly.toml` and `.vscode/settings.json`.

---

## Phase 3 & Part C: SQLite Orders/Tickets + Hybrid RAG + SaaS UI Redesign
- **Goal:**
  - Part C: Generated 1,000 orders (`data/orders.csv`) + 60 tickets (`data/tickets.csv`) seeded into SQLite (`data/daily_brew.db`) with composite B-tree indexes (`ix_orders_phone_created`, `ix_orders_status_created`, `awb`), search by phone/Order ID/AWB, status-based editable replies, and SLA risk flags (`>7d shipped`, `>1 open ticket`).
  - Part B Step 4: Built `BM25Retriever`, `QdrantKBStore`, `OllamaEmbeddingClient` (with automatic fallback from `qwen3-embedding:0.6b` to installed `bge-m3:latest`), `HybridKBRetriever` (RRF), and `OptimizedBrewBuddyService` (Skip-LLM order-status fast path, normalized answer cache, Top-3 retrieval, model routing `openai/gpt-oss-20b` vs `openai/gpt-oss-120b`).
  - UI Redesign: Transformed `frontend/` into an espresso-and-cream SaaS CX Console across 6 App Router pages (`/`, `/brew-buddy`, `/orders`, `/tickets`, `/evaluation`, `/settings`).
- **Mistake Caught #4 (UI Cache):** Running `next build` while `next dev` was active overwrote `.next/` and caused CSS 404 in browser until `next dev` was restarted cleanly.
- **Mistake Caught #5 (Groq Model Access & Ollama Cold Timeout):** Account model check (`client.models.list()`) showed `openai/gpt-oss-120b` and `openai/gpt-oss-20b` active instead of `llama-3.1-8b-instant`, and `bge-m3:latest` cold-load exceeded 15s timeout -> increased `OllamaEmbeddingClient` timeout to `45s` and verified 1024-dim vector embedding.

---

## Phase 4 / Step 5: Live Benchmark Verification (`2026-12-13`)
- Executed all 15 questions in `eval/questions.txt` against live Groq API:
  - **Baseline (`openai/gpt-oss-120b`, Full KB):** `2758.4` avg input tokens, `195.47` avg output tokens, `₹96.89 / 1k Qs`, `16.03s` avg latency, `13/15` good (`Q08` & `Q09` off-topic answers routed non-coffee requests to support).
  - **Optimized (`OptimizedBrewBuddyService`):** `702.6` avg input tokens (`-74.5%`), `140.8` avg output tokens, `₹19.16 / 1k Qs` (`-80.2%`), `1.98s` avg latency, `15/15` good.

---

## Phase 5: UX Polish & Final Submission Alignment (`2026-12-14`)
- **Mistake Caught #6 (Brew Buddy Navigation Reset & Unbounded Chat Height):** In the Next.js console, keeping Brew Buddy threads inside local component state erased conversations when switching routes, and an unbounded chat card pushed the full page downward instead of scrolling internally. Fixed by lifting `chatThreads`, `activeChatThreadId`, and `chatMode` into `ConsoleContext` (backed by `sessionStorage`) and adding a bounded `overflow-y-auto` scroll area with auto-scroll in `BrewBuddyWorkspace.tsx`.
- **Submission Consistency Check:** Aligned `README.md`, `.env.example`, `backend/.env.example`, and `eval/comparison_report.md` so documented Groq model IDs, CORS origins, and the 5-column Part B comparison table match the actual measured benchmark runs.
