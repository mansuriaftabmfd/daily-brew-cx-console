import type { ReactNode } from "react";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-amber-900/15 bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-900 text-sm font-bold text-amber-50 shadow-sm"
              aria-hidden="true"
            >
              DB
            </div>
            <div>
              <p className="text-base font-semibold tracking-tight text-stone-900">
                Daily Brew
              </p>
              <p className="text-xs text-stone-600">CX Console</p>
            </div>
          </div>

          <span className="rounded-full border border-amber-900/20 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900">
            Phase 1 Foundation
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {children}
      </main>

      <footer className="border-t border-amber-900/10 bg-white/60">
        <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-4 text-xs text-stone-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>Daily Brew CX Console</span>
          <span>Local Development Environment</span>
        </div>
      </footer>
    </div>
  );
}
