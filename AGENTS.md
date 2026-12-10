# Daily Brew CX Console — Development Guide

## Project layout

- `frontend/`: Next.js and TypeScript web console.
- `backend/`: Python and FastAPI API service.
- `docs/`: Product, architecture, and operational documentation.
- `kb/`: Curated knowledge-base content and source references.
- `data/`: Local, non-sensitive development datasets only.
- `eval/`: Evaluation cases, rubrics, and results.
- `scripts/`: Repeatable developer and maintenance scripts.
- `ai-logs/`: AI-assisted work logs and prompts; never store secrets.
- `artifacts/`: Generated, reproducible outputs; do not hand-edit.

## Development rules

1. Keep the frontend on Next.js with TypeScript and the backend on FastAPI with Python.
2. Do not add credentials, production data, or personal data to the repository. Use environment variables and document new variables in `.env.example`.
3. Put API request/response models in `backend/app/schemas/`, domain models in `backend/app/models/`, and business logic in `backend/app/services/`.
4. Keep FastAPI route modules in `backend/app/api/`; register them through the application entry point.
5. Keep reusable frontend UI in `frontend/components/`, shared client utilities in `frontend/lib/`, global styles in `frontend/styles/`, and TypeScript definitions in `frontend/types/`.
6. Prefer small, focused changes. Do not implement speculative features or alter generated artifacts by hand.
7. Add or update tests alongside behavior changes. Keep backend tests in `backend/tests/`.
8. Before handing off a change, run the relevant formatter, type checks, and tests when the project tooling exists.
9. Preserve `baseline.py` if it is present; do not rename, delete, or overwrite it.

## Conventions

- Use `snake_case` for Python modules and `PascalCase` for React component files.
- Use TypeScript strict mode; avoid `any` unless it is narrowly justified.
- Add concise documentation for architecture decisions in `docs/`.
- Treat `data/`, `ai-logs/`, and `artifacts/` as local working areas unless a specific file is deliberately approved for version control.
