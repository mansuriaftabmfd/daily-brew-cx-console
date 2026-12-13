"use client";

import { Check, RefreshCw, RotateCcw, Server } from "lucide-react";
import { useState } from "react";
import { useConsole } from "@/components/layout/ConsoleContext";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { getApiBaseUrl } from "@/lib/api";
import type { ConsoleSettings } from "@/types/cx";

const ACCENT_OPTIONS: {
  value: ConsoleSettings["brandAccent"];
  label: string;
}[] = [
  { value: "#B77945", label: "Caramel Roast" },
  { value: "#3B2923", label: "Primary Espresso" },
  { value: "#26845B", label: "Botanical Sage" },
];

interface ToggleRowProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

function ToggleRow({
  id,
  label,
  description,
  checked,
  onChange,
}: ToggleRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div>
        <label htmlFor={id} className="text-sm font-medium text-[#302722]">
          {label}
        </label>
        <p className="text-xs text-[#81766E]">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
          checked ? "bg-[#3B2923]" : "bg-[#D6C9BC]"
        }`}
      >
        <span
          className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition ${
            checked ? "translate-x-5.5" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsWorkspace() {
  const {
    settings,
    updateSettings,
    resetSettings,
    backendState,
    health,
    backendError,
    refreshHealth,
    groqStatus,
    groqErrorDetail,
    addToast,
  } = useConsole();

  const [resetDialogOpen, setResetDialogOpen] = useState(false);

  return (
    <div className="space-y-6">
      {/* Prototype Notice */}
      <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-[#302722]">
              Workspace Settings
            </h2>
            <Badge tone="accent">Local Prototype Settings</Badge>
          </div>
          <p className="mt-1 text-xs text-[#81766E]">
            Preferences below are stored in your browser&apos;s localStorage
            and affect only this local prototype UI.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setResetDialogOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7DDD2] bg-white px-3.5 py-2 text-xs font-semibold text-[#302722] hover:bg-[#FAF7F2]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Defaults
        </button>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {/* GENERAL */}
          <Card>
            <CardHeader
              title="GENERAL"
              subtitle="Workspace identity & connection polling (Local prototype setting)"
            />
            <div className="space-y-4 p-5">
              <div>
                <label
                  htmlFor="workspace-name"
                  className="block text-xs font-semibold text-[#302722]"
                >
                  Workspace Name
                </label>
                <input
                  id="workspace-name"
                  type="text"
                  value={settings.workspaceName}
                  onChange={(e) =>
                    updateSettings({ workspaceName: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-xl border border-[#E7DDD2] bg-[#FAF7F2] px-3.5 py-2 text-sm text-[#302722] focus:border-[#B77945] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="support-email"
                  className="block text-xs font-semibold text-[#302722]"
                >
                  Support Escalation Email
                </label>
                <input
                  id="support-email"
                  type="email"
                  value={settings.supportEmail}
                  onChange={(e) =>
                    updateSettings({ supportEmail: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-xl border border-[#E7DDD2] bg-[#FAF7F2] px-3.5 py-2 text-sm text-[#302722] focus:border-[#B77945] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="border-t border-[#F0E8DF] pt-2">
                <ToggleRow
                  id="auto-refresh-health"
                  label="Auto-check backend health every 30s"
                  description="Periodically polls /api/v1/health in the background (local UI preference)."
                  checked={settings.autoRefreshHealth}
                  onChange={(val) => {
                    updateSettings({ autoRefreshHealth: val });
                    addToast("General setting updated", undefined, "success");
                  }}
                />
              </div>
            </div>
          </Card>

          {/* NOTIFICATIONS */}
          <Card>
            <CardHeader
              title="NOTIFICATIONS"
              subtitle="Support alert preferences (Local prototype setting)"
            />
            <div className="divide-y divide-[#F0E8DF] px-5 py-2">
              <ToggleRow
                id="notif-delayed"
                label="Delayed shipment SLA alerts"
                description="Highlight shipments in transit longer than 7 days."
                checked={settings.delayedShipmentAlerts}
                onChange={(val) => {
                  updateSettings({ delayedShipmentAlerts: val });
                  addToast("Notification preference saved", undefined, "info");
                }}
              />
              <ToggleRow
                id="notif-multi-ticket"
                label="Multiple open ticket alerts"
                description="Flag customers who have more than 1 active open ticket."
                checked={settings.multiTicketAlerts}
                onChange={(val) => {
                  updateSettings({ multiTicketAlerts: val });
                  addToast("Notification preference saved", undefined, "info");
                }}
              />
              <ToggleRow
                id="notif-sound"
                label="Desktop chime on status change"
                description="Local prototype preference (no OS push notifications)."
                checked={settings.soundAlerts}
                onChange={(val) => {
                  updateSettings({ soundAlerts: val });
                  addToast("Notification preference saved", undefined, "info");
                }}
              />
            </div>
          </Card>

          {/* APPEARANCE */}
          <Card>
            <CardHeader
              title="APPEARANCE"
              subtitle="Layout density, motion, and accent (Local prototype setting)"
            />
            <div className="space-y-4 p-5">
              <div className="divide-y divide-[#F0E8DF]">
                <ToggleRow
                  id="compact-tables"
                  label="Compact tables"
                  description="Reduces row padding in Order Management and Support Tickets tables."
                  checked={settings.compactTables}
                  onChange={(val) => {
                    updateSettings({ compactTables: val });
                    addToast(
                      "Table density updated",
                      val ? "Compact mode enabled." : "Comfortable mode enabled.",
                      "success",
                    );
                  }}
                />
                <ToggleRow
                  id="reduce-motion"
                  label="Reduce motion"
                  description="Minimizes transitions and pulse animations across the console."
                  checked={settings.reduceMotion}
                  onChange={(val) => {
                    updateSettings({ reduceMotion: val });
                    addToast("Motion preference saved", undefined, "success");
                  }}
                />
              </div>

              <div className="border-t border-[#F0E8DF] pt-4">
                <p className="text-xs font-semibold text-[#302722]">
                  Brand Accent
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2.5">
                  {ACCENT_OPTIONS.map((opt) => {
                    const selected = settings.brandAccent === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          updateSettings({ brandAccent: opt.value });
                          addToast(
                            "Brand accent updated",
                            `Switched to ${opt.label}.`,
                            "success",
                          );
                        }}
                        className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                          selected
                            ? "border-[#302722] bg-[#FAF7F2] text-[#302722]"
                            : "border-[#E7DDD2] bg-white text-[#81766E] hover:bg-[#FAF7F2]"
                        }`}
                      >
                        <span
                          className="flex h-4 w-4 items-center justify-center rounded-full text-white"
                          style={{ backgroundColor: opt.value }}
                        >
                          {selected && <Check className="h-2.5 w-2.5" />}
                        </span>
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* Live System & API Status Diagnostics */}
        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader
              title="Backend & AI Service Status"
              subtitle="Live diagnostics from separate health & AI checks"
              action={
                <button
                  type="button"
                  onClick={() => void refreshHealth()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7DDD2] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-medium text-[#302722] hover:bg-[#F0E8DF]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Recheck
                </button>
              }
            />

            <div className="space-y-4 p-5 text-xs">
              <div className="rounded-xl border border-[#E7DDD2] bg-[#FAF7F2] p-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 font-semibold text-[#302722]">
                    <Server className="h-4 w-4 text-[#B77945]" />
                    FastAPI Backend
                  </span>
                  <Badge
                    tone={
                      backendState === "connected"
                        ? "success"
                        : backendState === "loading"
                          ? "warning"
                          : "danger"
                    }
                  >
                    {backendState === "connected"
                      ? "Backend Connected"
                      : backendState === "loading"
                        ? "Checking..."
                        : "Backend Disconnected"}
                  </Badge>
                </div>

                <p className="mt-2 font-mono text-[11px] text-[#81766E]">
                  {getApiBaseUrl()}/api/v1/health
                </p>

                {health ? (
                  <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-[#E7DDD2] pt-3">
                    <div>
                      <dt className="text-[#81766E]">Service</dt>
                      <dd className="font-semibold text-[#302722]">
                        {health.service}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#81766E]">Version</dt>
                      <dd className="font-semibold text-[#302722]">
                        {health.version} ({health.environment})
                      </dd>
                    </div>
                  </dl>
                ) : (
                  backendError && (
                    <p className="mt-2 text-[#B43734]">{backendError}</p>
                  )
                )}
              </div>

              <div className="rounded-xl border border-[#E7DDD2] bg-[#FAF7F2] p-4">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#302722]">
                    Groq LLM Service
                  </span>
                  <Badge
                    tone={
                      groqStatus === "connected"
                        ? "success"
                        : groqStatus === "auth_failed" ||
                            groqStatus === "unavailable"
                          ? "danger"
                          : "neutral"
                    }
                  >
                    {groqStatus === "connected"
                      ? "Groq Connected"
                      : groqStatus === "auth_failed"
                        ? "Authentication Failed"
                        : groqStatus === "unavailable"
                          ? "Service Unavailable"
                          : "Not Checked Yet"}
                  </Badge>
                </div>
                <p className="mt-2 leading-relaxed text-[#81766E]">
                  {groqErrorDetail ??
                    "Groq status updates based on actual API responses from Brew Buddy AI. No credentials are stored in the frontend."}
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={resetDialogOpen}
        title="Reset local prototype settings?"
        description="This restores default workspace name, notifications, table density, motion, and Caramel Roast accent in localStorage."
        confirmLabel="Reset Settings"
        danger
        onConfirm={() => {
          resetSettings();
          setResetDialogOpen(false);
          addToast("Settings reset", "Restored local defaults.", "info");
        }}
        onCancel={() => setResetDialogOpen(false)}
      />
    </div>
  );
}
