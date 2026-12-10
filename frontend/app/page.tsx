import { BackendStatusCard } from "@/components/BackendStatusCard";

export default function HomePage() {
  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-amber-900/15 bg-gradient-to-br from-amber-900 to-stone-900 p-6 text-amber-50 shadow-sm sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-amber-200">
          Customer Experience Operations
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
          Daily Brew CX Console
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-amber-100/90 sm:text-base">
          Welcome to the Daily Brew customer support workspace. Phase 1
          establishes the core Next.js frontend shell, FastAPI backend service,
          environment configuration, and live API health connectivity.
        </p>
      </section>

      <BackendStatusCard />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-stone-900">
            1. Frontend Shell
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
            Next.js App Router, strict TypeScript, Tailwind CSS, and typed API
            client utilities.
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-stone-900">
            2. Backend API
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
            FastAPI service with versioned routing, Pydantic settings, CORS, and
            Swagger UI at <code className="font-mono">/docs</code>.
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-stone-900">
            3. Next Phases
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
            SQLite order persistence, Qdrant hybrid RAG retrieval, and Groq AI
            workflows will be added in upcoming phases.
          </p>
        </div>
      </section>
    </div>
  );
}
