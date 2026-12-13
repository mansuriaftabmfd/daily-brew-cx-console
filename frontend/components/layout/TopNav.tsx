"use client";

import {
  Bell,
  Check,
  ChevronDown,
  HelpCircle,
  Menu,
  RefreshCw,
  Search,
  Settings,
  User,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { useConsole } from "@/components/layout/ConsoleContext";
import { Badge } from "@/components/ui/Badge";

const PAGE_TITLES: Record<string, string> = {
  "/": "Overview Dashboard",
  "/brew-buddy": "Brew Buddy AI",
  "/orders": "Order Management",
  "/tickets": "Support Tickets",
  "/evaluation": "AI Evaluation",
  "/settings": "Settings",
};

interface TopNavProps {
  onOpenMobileMenu: () => void;
}

export function TopNav({ onOpenMobileMenu }: TopNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    backendState,
    backendError,
    refreshHealth,
    groqStatus,
    groqErrorDetail,
    notifications,
    markAllNotificationsRead,
    settings,
  } = useConsole();

  const [quickSearch, setQuickSearch] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const pageTitle = PAGE_TITLES[pathname] ?? "Overview Dashboard";
  const unreadCount = notifications.filter((n) => !n.read).length;

  function handleQuickSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = quickSearch.trim();
    if (!q) {
      return;
    }
    router.push(`/orders?q=${encodeURIComponent(q)}`);
    setQuickSearch("");
  }

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[#E7DDD2] bg-white/95 backdrop-blur-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E7DDD2] text-[#302722] hover:bg-[#FAF7F2] lg:hidden"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>

            <div>
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-1.5 text-[11px] font-medium text-[#81766E]"
              >
                <span>Daily Brew</span>
                <span>/</span>
                <span className="text-[#302722]">{pageTitle}</span>
              </nav>
              <h1 className="text-base font-semibold tracking-tight text-[#302722] sm:text-lg">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex flex-1 items-center justify-end gap-2 sm:gap-3">
            <form
              onSubmit={handleQuickSearch}
              className="hidden max-w-xs flex-1 md:block"
            >
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#81766E]" />
                <input
                  type="text"
                  value={quickSearch}
                  onChange={(e) => setQuickSearch(e.target.value)}
                  placeholder="Quick order lookup (ID, Phone, AWB)..."
                  aria-label="Quick order lookup"
                  className="w-full rounded-xl border border-[#E7DDD2] bg-[#FAF7F2] py-1.5 pl-8 pr-3 text-xs text-[#302722] placeholder:text-[#81766E] focus:border-[#B77945] focus:bg-white focus:outline-none"
                />
              </div>
            </form>

            <div className="hidden items-center gap-1.5 xl:flex">
              <Badge tone="accent">Development Preview</Badge>

              <button
                type="button"
                onClick={() => void refreshHealth()}
                title={
                  backendError ??
                  "Click to re-check FastAPI /api/v1/health connection"
                }
                className="inline-flex items-center"
              >
                <Badge
                  tone={
                    backendState === "connected"
                      ? "success"
                      : backendState === "loading"
                        ? "warning"
                        : "danger"
                  }
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      backendState === "connected"
                        ? "bg-[#26845B]"
                        : backendState === "loading"
                          ? "animate-pulse bg-[#D99A32]"
                          : "bg-[#D9534F]"
                    }`}
                  />
                  {backendState === "connected"
                    ? "Backend Connected"
                    : backendState === "loading"
                      ? "Checking API..."
                      : "Backend Disconnected"}
                </Badge>
              </button>

              <Badge
                tone={
                  groqStatus === "connected"
                    ? "success"
                    : groqStatus === "auth_failed" || groqStatus === "unavailable"
                      ? "danger"
                      : "neutral"
                }
                className="cursor-default"
              >
                <span title={groqErrorDetail ?? undefined}>
                  {groqStatus === "connected"
                    ? "Groq Connected"
                    : groqStatus === "auth_failed"
                      ? "Groq Auth Failed"
                      : groqStatus === "unavailable"
                        ? "Groq Unavailable"
                        : "Groq: Not Checked"}
                </span>
              </Badge>
            </div>

            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setProfileOpen(false);
                }}
                aria-label="Open notifications"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E7DDD2] bg-white text-[#302722] transition hover:bg-[#FAF7F2]"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#D9534F]" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#E7DDD2] bg-white p-3 shadow-xl">
                  <div className="flex items-center justify-between border-b border-[#F0E8DF] pb-2">
                    <span className="text-xs font-semibold text-[#302722]">
                      Notifications ({unreadCount} unread)
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#B77945] hover:underline"
                    >
                      <Check className="h-3 w-3" />
                      Mark all read
                    </button>
                  </div>

                  <div className="mt-2 max-h-60 space-y-2 overflow-y-auto">
                    {notifications.map((item) => (
                      <div
                        key={item.id}
                        className={`rounded-xl border p-2.5 text-xs ${
                          item.read
                            ? "border-[#F0E8DF] bg-[#FAF7F2]/60 text-[#81766E]"
                            : "border-[#E7DDD2] bg-[#FAF7F2] text-[#302722]"
                        }`}
                      >
                        <p className="font-semibold">{item.title}</p>
                        <p className="mt-0.5 leading-relaxed text-[#81766E]">
                          {item.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Help Button */}
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label="Open workspace help"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E7DDD2] bg-white text-[#302722] transition hover:bg-[#FAF7F2]"
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E7DDD2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#302722] transition hover:bg-[#FAF7F2]"
              >
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-white"
                  style={{ backgroundColor: settings.brandAccent }}
                >
                  ST
                </span>
                <span className="hidden sm:inline">Support Team</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#81766E]" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-[#E7DDD2] bg-white p-2 shadow-xl">
                  <div className="border-b border-[#F0E8DF] px-3 py-2">
                    <p className="text-xs font-semibold text-[#302722]">
                      Support Team
                    </p>
                    <p className="truncate text-[11px] text-[#81766E]">
                      {settings.supportEmail}
                    </p>
                  </div>

                  <div className="mt-1 space-y-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        void refreshHealth();
                        setProfileOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[#302722] hover:bg-[#FAF7F2]"
                    >
                      <RefreshCw className="h-3.5 w-3.5 text-[#81766E]" />
                      Refresh Backend Status
                    </button>

                    <Link
                      href="/settings"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-[#302722] hover:bg-[#FAF7F2]"
                    >
                      <Settings className="h-3.5 w-3.5 text-[#81766E]" />
                      Workspace Settings
                    </Link>

                    <Link
                      href="/evaluation"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-[#302722] hover:bg-[#FAF7F2]"
                    >
                      <User className="h-3.5 w-3.5 text-[#81766E]" />
                      AI Evaluation Status
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Help Modal */}
      {helpOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="help-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#251B17]/45 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#E7DDD2] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#F0E8DF] pb-3">
              <h2
                id="help-modal-title"
                className="text-base font-semibold text-[#302722]"
              >
                Daily Brew CX Console — Quick Guide
              </h2>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                aria-label="Close help modal"
                className="rounded-lg p-1 text-[#81766E] hover:bg-[#F0E8DF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm text-[#302722]">
              <p className="text-xs leading-relaxed text-[#81766E]">
                This workspace is currently in{" "}
                <strong className="text-[#302722]">Development Preview</strong>.
                Backend connectivity and Groq AI authentication are monitored
                separately.
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-xs text-[#302722]">
                <li>
                  <strong>Overview Dashboard:</strong> Shows live SQLite metrics
                  when FastAPI is running, or clearly labelled{" "}
                  <code>DEMO DATA</code> when offline.
                </li>
                <li>
                  <strong>Brew Buddy AI:</strong> Sends real requests to the
                  backend API and displays genuine Groq errors if credentials are
                  not configured.
                </li>
                <li>
                  <strong>Order Management &amp; Support Tickets:</strong>{" "}
                  Search by Order ID, Phone, or AWB, inspect shipment history,
                  and draft or copy support replies.
                </li>
                <li>
                  <strong>AI Evaluation:</strong> Displays baseline vs.
                  optimized evaluation criteria honestly without invented
                  metrics.
                </li>
              </ul>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="rounded-xl bg-[#3B2923] px-4 py-2 text-xs font-medium text-white hover:bg-[#251B17]"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
