# AI Notes — Daily Brew CX Console

Genuine log of AI mistakes caught and fixed during development, plus deliberate engineering decisions.

---

## 3 Places Where the AI Got Something Wrong or Sub-Optimal (and How We Caught & Fixed It)

1. **ESLint Scanning Compiled `.next/` Build Artifacts After `next build`**
   - **What went wrong:** Initially `frontend/eslint.config.mjs` did not define an `ignores` block. When `npm run lint` ran *before* `next build`, it passed; once `next build` generated `frontend/.next/`, running `npm run lint` failed with **3,628 errors** inside compiled bundle files plus an `import/no-anonymous-default-export` warning.
   - **How it was caught & fixed:** We ran `npm run lint` *after* `npm run build` during Phase 1 verification, added `ignores: [".next/**", "out/**", "node_modules/**", "next-env.d.ts"]`, and assigned the exported config to `const eslintConfig`.

2. **Initial Knowledge Base (`kb/01`–`kb/05` & `kb/12`) Contradicted the Company PDF**
   - **What went wrong:** Before comparing against the company assignment PDF (`Tech Intern: Take-home Assignment`), the AI drafted KB files with different policy numbers (e.g., 10 days cold brew shelf life at 2–5°C, 6 weeks bean storage, 2–3 days shipping) and named the assistant "Daily Brew assistant" instead of **Brew Buddy**.
   - **How it was caught & fixed:** Side-by-side verification against the PDF's exact `kb-001`–`kb-005` entries caught every numeric discrepancy. We replaced `kb/01`–`kb/05` with exact `kb-001`–`kb-005` facts, fixed `kb/12` to say `2–6°C` and `7 days`, added root `baseline.py` + `eval/questions.txt`, and wrote automated Pytest assertions (`test_original_five_kb_facts_and_no_kb012_contradiction`) to prevent regressions.

3. **IDE Type Checker (`Pyrefly`) Failing on `backend/` Imports (`Pyrefly(missing-import)`)**
   - **What went wrong:** Because `baseline.py` and `scripts/baseline.py` modified `sys.path` at runtime to import `app.*` from `backend/`, the IDE's static checker (`Pyrefly`) looked in root `.venv` instead of `backend/.venv` and flagged 5 false `missing-import` errors in the Problems panel.
   - **How it was caught & fixed:** Inspected the IDE diagnostic output and added `pyrefly.toml` (`search-path = [".", "backend"]`, `python-interpreter-path = "backend/.venv/Scripts/python.exe"`) plus `.vscode/settings.json` so static analysis matches runtime imports.

---

## 1 Decision Made Deliberately Against an AI Shortcut

- **Using Clean OOP Layers + Embedded Local Qdrant & SQLite Instead of Single-File Scripts:**
  - Rather than placing CSV parsing, SQL queries, BM25/vector search, and Groq API calls directly inside route handlers or one giant `app.py`, we separated them into **Repository (`OrderRepository`, `TicketRepository`, `KnowledgeBaseRepository`)**, **Integration (`GroqLLMClient`, `OllamaEmbeddingClient`, `QdrantKBStore`)**, **Service (`OrderSupportService`, `BaselineQAService`, `OptimizedBrewBuddyService`)**, and **API (`endpoints/*.py`)** layers, with local on-disk Qdrant + BM25 fallback so reviewers can run the entire stack in under 5 minutes without Docker or external services.
