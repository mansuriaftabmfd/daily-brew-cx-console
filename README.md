# Daily Brew CX Console ("Brew Buddy" + Support Desk)

Full-stack customer experience console and AI support optimizer built with **Next.js (App Router + TypeScript + Tailwind CSS)**, **Python FastAPI**, **SQLite + SQLAlchemy**, **Hybrid RAG (Qdrant + Ollama `qwen3-embedding:0.6b` + BM25)**, and **Groq**.

---

## Run Locally in Under 5 Minutes

### 1. Backend Setup (FastAPI + SQLite + Hybrid RAG)
```powershell
cd E:\For_GutBasket
python -m venv backend\.venv
.\backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt

# Generate 1,000 orders + support tickets CSVs (already committed in data/)
.\backend\.venv\Scripts\python.exe scripts\generate_data.py

# Configure your local Groq API key in backend/.env (never commit secrets)
Copy-Item backend\.env.example backend\.env
# Edit backend/.env and set GROQ_API_KEY=...

# Start FastAPI (auto-initializes SQLite and seeds data/orders.csv + data/tickets.csv)
cd backend
..\backend\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```
- Swagger API Docs: `http://127.0.0.1:8000/docs`
- Health Check: `http://127.0.0.1:8000/api/v1/health`

### 2. Frontend Setup (Next.js App Router)
```powershell
cd E:\For_GutBasket\frontend
Copy-Item .env.example .env.local
npm install
npm run dev
```
- Open `http://127.0.0.1:3000` for the **Overview Dashboard**, **Brew Buddy AI**, **Order Management**, **Support Tickets**, and **AI Evaluation** workspace.

### 3. Run Tests & Linters
```powershell
cd E:\For_GutBasket\backend
.\.venv\Scripts\python.exe -m pytest -v
.\.venv\Scripts\python.exe -m ruff check app tests ..\baseline.py ..\scripts\baseline.py ..\scripts\generate_data.py ..\scripts\benchmark_optimized.py

cd E:\For_GutBasket\frontend
npm run typecheck
npm run lint
npm run build
```

---

## Part B: Brew Buddy Baseline vs. Optimized Architecture

### Cost Optimizations Implemented (`OptimizedBrewBuddyService`)
1. **Top-3 Hybrid Retrieval (Qdrant Dense + BM25 + RRF):** Sends only the 3 most relevant KB entries from `kb/` instead of stuffing all 17 KB documents into every prompt (gracefully falls back to BM25 if local Ollama is offline).
2. **Skip-LLM Order-Status Fast Path:** Detects personal order-status tracking queries and returns the KB-004 support handover reply immediately (`0` LLM tokens).
3. **Model Routing:** Routes routine single-topic questions to the configured fast model (`GROQ_FAST_MODEL`, benchmarked on `openai/gpt-oss-20b`) and sensitive/complex questions (medical, angry escalation) to the larger model (`GROQ_MODEL`, benchmarked on `openai/gpt-oss-120b`).
4. **Normalized Query Cache:** Caches repeated or near-identical questions (`0` LLM tokens on repeat).

### Benchmark Commands & Results Table
Run both scripts after setting `GROQ_API_KEY` (and optional pricing/FX env vars) in `backend/.env`:
```powershell
cd E:\For_GutBasket
.\backend\.venv\Scripts\python.exe baseline.py
.\backend\.venv\Scripts\python.exe scripts\benchmark_optimized.py
```

**Cost Formula Used (`backend/app/services/cost_calculator.py`, verified rates as of `2026-12-13`, FX `₹92.36/USD`):**
$$\text{Est. cost per 1,000 questions (₹)} = \frac{1000}{1{,}000{,}000} \times (\text{avg\_input\_tokens} \times P_{\text{in}} + \text{avg\_output\_tokens} \times P_{\text{out}}) \times R_{\text{USD}\to\text{INR}}$$
- `openai/gpt-oss-120b`: `$0.33 / 1M` input, `$0.71 / 1M` output
- `openai/gpt-oss-20b`: `$0.17 / 1M` input, `$0.36 / 1M` output

| Version | Avg input tokens | Avg output tokens | Est. cost per 1,000 questions (₹) | Avg latency (s) | Good answers (out of 15) |
| :--- | ---: | ---: | ---: | ---: | ---: |
| Baseline (`baseline.py`, `gpt-oss-120b`) | 2758.4 | 195.47 | ₹96.89 | 16.03 | 13 / 15 |
| Optimized (`OptimizedBrewBuddyService`) | 702.6 | 140.80 | ₹19.16 | 1.98 | 15 / 15 |

**Measured Savings:** **74.5% input token reduction**, **80.2% cost reduction per 1,000 questions**, and **8× lower average latency** (`16.03s -> 1.98s`), while improving off-topic refusal accuracy (`13/15 -> 15/15`). *(Detailed responses, grades, and comparison summary live in `eval/baseline_report.md`, `eval/comparison_report.md`, `results_optimized.json`, and `eval/evaluation_grades.json`.)*

### Bonus: Multi-Country Launch (Dubai / UAE) Without Copy-Pasting
To support Dubai alongside India without duplicating prompts or code:
- Externalize country settings into a `MarketConfig` registry (`country_code`, `currency_symbol`, `delivery_sla`, `support_email`, `supported_languages`), e.g. `configs/markets/ae.json` (`AED`, `1–2 business days` Dubai metro, `en`/`ar`).
- Partition KB folders by market (`kb/shared/` + `kb/markets/{country_code}/`) and filter Qdrant payloads with `market_code` metadata.
- Detect request language (`en`, `hi-en`, `ar`) and pass the market's currency and SLA variables dynamically into the system prompt template.

---

## Part C: Scaling "Where Is My Order?" to 1 Lakh (100,000+) Orders

If `orders.csv` grew to **100,000+ rows**, scanning a CSV file linearly on every lookup ($O(N)$) would become slow under concurrent support agents.

This implementation already backs Part C with **SQLite + SQLAlchemy** (`backend/app/models/order.py`) using **B-tree database indexes**:
- `order_id` (`PRIMARY KEY` unique B-tree index) for instant $O(\log N)$ lookup by order ID.
- `ix_orders_phone_created` (composite index on `(customer_phone, created_at)`) so looking up a customer's full order history sorted newest-first reads directly from the index without scanning all 1 lakh rows.
- `awb` (`index=True`) for fast courier tracking lookups.
- `ix_orders_status_created` (composite index on `(status, created_at)`) so finding all orders `"shipped > 7 days ago and still not delivered"` avoids full-table scans.

---

## What I Would Do Next With Another Week
1. Run automated LLM-as-a-judge + manual scoring across expanded multilingual (Hindi/Hinglish/Arabic) test cases.
2. Migrate SQLite to PostgreSQL + Alembic migrations and add pagination for multi-thousand-ticket queues.
3. Add Redis for shared cross-worker semantic caching and rate limiting.
4. Add unit-tested end-to-end Playwright browser tests and streaming SSE replies in the Next.js console.
