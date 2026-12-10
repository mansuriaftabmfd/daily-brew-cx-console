"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchHealthStatus, getApiBaseUrl } from "@/lib/api";
import type { ConnectionState, HealthResponse } from "@/types/health";

export function BackendStatusCard() {
  const [connectionState, setConnectionState] =
    useState<ConnectionState>("loading");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const apiBaseUrl = getApiBaseUrl();
  const healthEndpoint = `${apiBaseUrl}/api/v1/health`;

  const checkHealth = useCallback(async (signal?: AbortSignal) => {
    setConnectionState("loading");
    setErrorMessage(null);

    try {
      const data = await fetchHealthStatus(signal);
      if (signal?.aborted) {
        return;
      }
      setHealth(data);
      setConnectionState("connected");
    } catch (error) {
      if (signal?.aborted) {
        return;
      }
      setHealth(null);
      setConnectionState("disconnected");
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to reach the FastAPI backend.",
      );
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void checkHealth(controller.signal);
    return () => {
      controller.abort();
    };
  }, [checkHealth]);

  const badgeStyles: Record<ConnectionState, string> = {
    loading: "border-amber-300 bg-amber-50 text-amber-800",
    connected: "border-emerald-300 bg-emerald-50 text-emerald-800",
    disconnected: "border-rose-300 bg-rose-50 text-rose-800",
  };

  const badgeLabels: Record<ConnectionState, string> = {
    loading: "Checking...",
    connected: "Connected",
    disconnected: "Disconnected",
  };

  return (
    <section
      aria-labelledby="backend-status-heading"
      className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2
            id="backend-status-heading"
            className="text-lg font-semibold text-stone-900"
          >
            Backend Connection Status
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            Live check against{" "}
            <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-xs text-stone-800">
              {healthEndpoint}
            </code>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${badgeStyles[connectionState]}`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                connectionState === "loading"
                  ? "animate-pulse bg-amber-500"
                  : connectionState === "connected"
                    ? "bg-emerald-600"
                    : "bg-rose-600"
              }`}
              aria-hidden="true"
            />
            {badgeLabels[connectionState]}
          </span>

          <button
            type="button"
            onClick={() => void checkHealth()}
            disabled={connectionState === "loading"}
            className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Retry
          </button>
        </div>
      </div>

      {connectionState === "loading" && (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-sm text-amber-900">
          Contacting FastAPI health endpoint...
        </div>
      )}

      {connectionState === "connected" && health && (
        <dl className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-stone-500">
              Service
            </dt>
            <dd className="mt-1 font-medium text-stone-900">{health.service}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-stone-500">
              Version
            </dt>
            <dd className="mt-1 font-medium text-stone-900">{health.version}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-stone-500">
              Environment
            </dt>
            <dd className="mt-1 font-medium text-stone-900">
              {health.environment}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-stone-500">
              Server Timestamp
            </dt>
            <dd className="mt-1 font-mono text-xs text-stone-800">
              {health.timestamp}
            </dd>
          </div>
        </dl>
      )}

      {connectionState === "disconnected" && (
        <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50/60 p-4 text-sm text-rose-900">
          <p className="font-medium">
            Could not connect to the FastAPI backend service.
          </p>
          {errorMessage && (
            <p className="mt-1 text-xs text-rose-800">Details: {errorMessage}</p>
          )}
          <p className="mt-2 text-xs text-rose-800">
            Make sure the backend server is running at{" "}
            <code className="rounded bg-rose-100 px-1 py-0.5 font-mono">
              {apiBaseUrl}
            </code>{" "}
            and check{" "}
            <code className="rounded bg-rose-100 px-1 py-0.5 font-mono">
              NEXT_PUBLIC_API_BASE_URL
            </code>
            .
          </p>
        </div>
      )}
    </section>
  );
}
