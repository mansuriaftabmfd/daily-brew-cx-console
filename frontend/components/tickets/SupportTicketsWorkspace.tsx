"use client";

import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  FileText,
  Package,
  RefreshCw,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useConsole } from "@/components/layout/ConsoleContext";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { fetchTickets, saveTicketReply } from "@/lib/api";
import { DEMO_TICKETS } from "@/lib/demo-data";
import type { TicketWithContext } from "@/types/cx";

type TicketTab = "open" | "in_progress" | "resolved" | "urgent" | "multi";

const TICKET_TABS: { key: TicketTab; label: string }[] = [
  { key: "open", label: "Open Tickets" },
  { key: "in_progress", label: "In Progress" },
  { key: "resolved", label: "Resolved" },
  { key: "urgent", label: "Urgent Tickets" },
  { key: "multi", label: "Multiple Open Tickets" },
];

export function SupportTicketsWorkspace() {
  const searchParams = useSearchParams();
  const { settings, addToast } = useConsole();

  const initialFilterParam = (searchParams.get("filter") as TicketTab) ?? "open";
  const initialTicketParam = searchParams.get("ticket");

  const [activeTab, setActiveTab] = useState<TicketTab>(
    TICKET_TABS.some((t) => t.key === initialFilterParam)
      ? initialFilterParam
      : "open",
  );
  const [tickets, setTickets] = useState<TicketWithContext[]>([]);
  const [inProgressIds, setInProgressIds] = useState<Record<string, boolean>>(
    {},
  );
  const [isDemoData, setIsDemoData] = useState(false);
  const [loading, setLoading] = useState(true);

  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(
    initialTicketParam,
  );
  const [draftReply, setDraftReply] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmResolveOpen, setConfirmResolveOpen] = useState(false);

  const loadAllTickets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchTickets("all");
      setTickets(res.tickets);
      setIsDemoData(false);
    } catch {
      setTickets(DEMO_TICKETS);
      setIsDemoData(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllTickets();
  }, [loadAllTickets]);

  useEffect(() => {
    if (TICKET_TABS.some((t) => t.key === initialFilterParam)) {
      setActiveTab(initialFilterParam);
    }
  }, [initialFilterParam]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.ticket_id === selectedTicketId) ?? null,
    [selectedTicketId, tickets],
  );

  useEffect(() => {
    if (selectedTicket) {
      setDraftReply(
        selectedTicket.saved_reply ?? selectedTicket.suggested_reply,
      );
    }
  }, [selectedTicket]);

  const customerPreviousTickets = useMemo(() => {
    if (!selectedTicket) {
      return [];
    }
    return tickets.filter(
      (t) =>
        t.customer_phone === selectedTicket.customer_phone &&
        t.ticket_id !== selectedTicket.ticket_id,
    );
  }, [selectedTicket, tickets]);

  const filteredTickets = useMemo(() => {
    return tickets.filter((ticket) => {
      const isResolved = ticket.status === "closed";
      const isInProgress =
        !isResolved &&
        (Boolean(inProgressIds[ticket.ticket_id]) ||
          Boolean(ticket.saved_reply));
      const isUrgent =
        !isResolved &&
        (ticket.is_delayed_shipment || ticket.has_multiple_open_tickets);

      if (activeTab === "open") {
        return !isResolved;
      }
      if (activeTab === "in_progress") {
        return isInProgress;
      }
      if (activeTab === "resolved") {
        return isResolved;
      }
      if (activeTab === "urgent") {
        return isUrgent;
      }
      return !isResolved && ticket.has_multiple_open_tickets;
    });
  }, [activeTab, inProgressIds, tickets]);

  async function handleCopyReply() {
    if (!draftReply.trim()) {
      return;
    }
    try {
      await navigator.clipboard?.writeText(draftReply);
      addToast("Reply copied", "Copied response to clipboard.", "success");
    } catch {
      addToast("Copy unavailable", "Select and copy text manually.", "error");
    }
  }

  async function handleSaveDraft() {
    if (!selectedTicket || !draftReply.trim()) {
      return;
    }
    setSaving(true);
    const tid = selectedTicket.ticket_id;

    try {
      if (!isDemoData) {
        const updated = await saveTicketReply(tid, draftReply.trim());
        setTickets((prev) =>
          prev.map((t) =>
            t.ticket_id === tid
              ? {
                  ...t,
                  saved_reply: updated.saved_reply,
                  updated_at: updated.updated_at,
                }
              : t,
          ),
        );
      } else {
        setTickets((prev) =>
          prev.map((t) =>
            t.ticket_id === tid
              ? {
                  ...t,
                  saved_reply: draftReply.trim(),
                  updated_at: new Date().toISOString(),
                }
              : t,
          ),
        );
      }
      setInProgressIds((prev) => ({ ...prev, [tid]: true }));
      addToast(
        "Draft saved",
        isDemoData
          ? `Saved ${tid} draft in local prototype state.`
          : `Saved ${tid} draft to SQLite.`,
        "success",
      );
    } catch (err) {
      addToast(
        "Save failed",
        err instanceof Error ? err.message : "Could not save draft.",
        "error",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleMarkResolved() {
    if (!selectedTicket || !draftReply.trim()) {
      return;
    }
    setConfirmResolveOpen(false);
    setSaving(true);
    const tid = selectedTicket.ticket_id;

    try {
      if (!isDemoData) {
        const updated = await saveTicketReply(tid, draftReply.trim(), "closed");
        setTickets((prev) =>
          prev.map((t) =>
            t.ticket_id === tid
              ? {
                  ...t,
                  status: updated.status,
                  saved_reply: updated.saved_reply,
                  updated_at: updated.updated_at,
                }
              : t,
          ),
        );
      } else {
        setTickets((prev) =>
          prev.map((t) =>
            t.ticket_id === tid
              ? {
                  ...t,
                  status: "closed",
                  saved_reply: draftReply.trim(),
                  updated_at: new Date().toISOString(),
                }
              : t,
          ),
        );
      }
      addToast(
        "Ticket marked resolved",
        `${tid} updated to closed (${isDemoData ? "local prototype state" : "SQLite"}).`,
        "success",
      );
    } catch (err) {
      addToast(
        "Resolution failed",
        err instanceof Error ? err.message : "Could not mark ticket resolved.",
        "error",
      );
    } finally {
      setSaving(false);
    }
  }

  function getPriorityInfo(ticket: TicketWithContext) {
    if (ticket.is_delayed_shipment || ticket.has_multiple_open_tickets) {
      return { label: "Urgent", tone: "danger" as const };
    }
    if (ticket.status === "closed") {
      return { label: "Low", tone: "neutral" as const };
    }
    return { label: "Normal", tone: "warning" as const };
  }

  function getDisplayStatus(ticket: TicketWithContext) {
    if (ticket.status === "closed") {
      return { label: "Resolved", tone: "success" as const };
    }
    if (inProgressIds[ticket.ticket_id] || ticket.saved_reply) {
      return { label: "In Progress", tone: "accent" as const };
    }
    return { label: "Open", tone: "warning" as const };
  }

  const rowPad = settings.compactTables ? "py-2" : "py-3.5";

  if (selectedTicket) {
    const priority = getPriorityInfo(selectedTicket);
    const displayStatus = getDisplayStatus(selectedTicket);

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedTicketId(null)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E7DDD2] bg-white px-4 py-2 text-xs font-semibold text-[#302722] transition hover:bg-[#F0E8DF]"
          >
            <ArrowLeft className="h-4 w-4" />
            Return to Tickets
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={priority.tone}>{priority.label} Priority</Badge>
            <Badge tone={displayStatus.tone}>{displayStatus.label}</Badge>
            {isDemoData && <Badge tone="warning">DEMO DATA</Badge>}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Customer Info & Associated Order */}
          <div className="space-y-5 lg:col-span-5">
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-mono text-base font-bold text-[#302722]">
                  {selectedTicket.ticket_id}
                </h2>
                <Badge tone="neutral">
                  <span className="capitalize">{selectedTicket.channel}</span>
                </Badge>
              </div>

              <div className="mt-3 rounded-xl border border-[#E7DDD2] bg-[#FAF7F2] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#81766E]">
                  Customer Message
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-[#302722]">
                  &ldquo;{selectedTicket.message}&rdquo;
                </p>
                <p className="mt-2 text-[11px] text-[#81766E]">
                  Received {new Date(selectedTicket.created_at).toLocaleString()}
                </p>
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="text-[#81766E]">Customer</dt>
                  <dd className="mt-0.5 font-semibold text-[#302722]">
                    {selectedTicket.latest_order?.customer_name ??
                      "Daily Brew Customer"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#81766E]">Phone</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-[#302722]">
                    {selectedTicket.customer_phone}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#81766E]">Open Tickets</dt>
                  <dd className="mt-0.5 font-semibold text-[#302722]">
                    {selectedTicket.open_ticket_count}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#81766E]">SLA Risk</dt>
                  <dd className="mt-0.5 font-semibold text-[#302722]">
                    {selectedTicket.is_delayed_shipment
                      ? "Shipped > 7 days"
                      : "Standard"}
                  </dd>
                </div>
              </dl>
            </Card>

            {/* Latest Associated Order */}
            <Card className="p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#81766E]">
                <Package className="h-3.5 w-3.5" />
                Latest Associated Order &amp; Delivery Status
              </div>
              {selectedTicket.latest_order ? (
                <div className="mt-3 space-y-2 rounded-xl border border-[#E7DDD2] bg-[#FAF7F2] p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-[#302722]">
                      {selectedTicket.latest_order.order_id}
                    </span>
                    <Badge
                      tone={
                        selectedTicket.latest_order.status === "delivered"
                          ? "success"
                          : selectedTicket.latest_order.status === "returned"
                            ? "danger"
                            : "accent"
                      }
                    >
                      <span className="capitalize">
                        {selectedTicket.latest_order.status}
                      </span>
                    </Badge>
                  </div>
                  <p className="text-[#302722]">
                    {selectedTicket.latest_order.items} · ₹
                    {selectedTicket.latest_order.total}
                  </p>
                  <p className="text-[#81766E]">
                    Courier:{" "}
                    {selectedTicket.latest_order.courier
                      ? `${selectedTicket.latest_order.courier} (${selectedTicket.latest_order.awb})`
                      : "Pending dispatch"}
                  </p>
                </div>
              ) : (
                <p className="mt-3 text-xs text-[#81766E]">
                  No associated order found for this phone number.
                </p>
              )}

              {/* Previous Tickets */}
              <div className="mt-5 border-t border-[#F0E8DF] pt-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#81766E]">
                  Previous Tickets ({customerPreviousTickets.length})
                </p>
                {customerPreviousTickets.length === 0 ? (
                  <p className="mt-2 text-xs text-[#81766E]">
                    No other tickets for this customer.
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {customerPreviousTickets.map((prev) => (
                      <button
                        key={prev.ticket_id}
                        type="button"
                        onClick={() => setSelectedTicketId(prev.ticket_id)}
                        className="w-full rounded-xl border border-[#E7DDD2] bg-white p-2.5 text-left text-xs hover:bg-[#FAF7F2]"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-semibold text-[#302722]">
                            {prev.ticket_id}
                          </span>
                          <Badge
                            tone={prev.status === "open" ? "warning" : "success"}
                          >
                            {prev.status}
                          </Badge>
                        </div>
                        <p className="mt-1 truncate text-[#81766E]">
                          {prev.message}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* Right: Suggested Response & Draft Controls */}
          <Card className="flex flex-col p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0E8DF] pb-3">
              <div>
                <h3 className="text-base font-semibold text-[#302722]">
                  Suggested Response Editor
                </h3>
                <p className="text-xs text-[#81766E]">
                  Edit, copy, or save your reply draft. No automatic WhatsApp or
                  email sending is performed.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDraftReply(selectedTicket.suggested_reply)}
                className="text-xs font-semibold text-[#B77945] hover:underline"
              >
                Reset to template
              </button>
            </div>

            <textarea
              rows={8}
              value={draftReply}
              onChange={(e) => setDraftReply(e.target.value)}
              aria-label="Editable ticket response"
              className="mt-4 w-full flex-1 rounded-2xl border border-[#E7DDD2] bg-[#FAF7F2] p-4 text-sm leading-relaxed text-[#302722] focus:border-[#B77945] focus:bg-white focus:outline-none"
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyReply()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7DDD2] bg-white px-3.5 py-2 text-xs font-semibold text-[#302722] hover:bg-[#FAF7F2]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy Reply
                </button>

                <button
                  type="button"
                  disabled={saving || !draftReply.trim()}
                  onClick={() => void handleSaveDraft()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7DDD2] bg-[#F0E8DF] px-3.5 py-2 text-xs font-semibold text-[#302722] hover:bg-[#E7DDD2] disabled:opacity-50"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Save Draft
                </button>
              </div>

              {selectedTicket.status !== "closed" && (
                <button
                  type="button"
                  disabled={saving || !draftReply.trim()}
                  onClick={() => setConfirmResolveOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition hover:opacity-95 disabled:opacity-50"
                  style={{ backgroundColor: settings.brandAccent }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Mark Resolved
                </button>
              )}
            </div>
          </Card>
        </div>

        <ConfirmDialog
          open={confirmResolveOpen}
          title={`Mark ${selectedTicket.ticket_id} as Resolved?`}
          description="This saves your edited reply and marks the ticket status as Resolved."
          confirmLabel="Mark Resolved"
          onConfirm={() => void handleMarkResolved()}
          onCancel={() => setConfirmResolveOpen(false)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-[#302722]">
                Support Tickets
              </h2>
              {isDemoData ? (
                <Badge tone="warning">DEMO DATA (Backend Offline)</Badge>
              ) : (
                <Badge tone="success">Live SQLite Tickets</Badge>
              )}
            </div>
            <p className="mt-1 text-xs text-[#81766E]">
              Select any ticket to inspect the customer&apos;s order context and
              edit a response draft.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadAllTickets()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7DDD2] bg-[#FAF7F2] px-3.5 py-2 text-xs font-semibold text-[#302722] hover:bg-[#F0E8DF]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#F0E8DF] pt-4">
          {TICKET_TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? "bg-[#3B2923] text-white"
                    : "bg-[#FAF7F2] text-[#81766E] hover:bg-[#F0E8DF] hover:text-[#302722]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </Card>

      <Card>
        <CardHeader
          title={`Tickets (${filteredTickets.length})`}
          subtitle="Click a row to open ticket details and suggested reply"
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#E7DDD2] bg-[#FAF7F2] text-[#81766E]">
                <th className="px-4 py-3 font-semibold">Ticket ID</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Phone</th>
                <th className="px-4 py-3 font-semibold">Message</th>
                <th className="px-4 py-3 font-semibold">Channel</th>
                <th className="px-4 py-3 font-semibold">Created Date</th>
                <th className="px-4 py-3 font-semibold">Priority</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E8DF]">
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-sm text-[#81766E]"
                  >
                    Loading support tickets...
                  </td>
                </tr>
              ) : filteredTickets.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-sm text-[#81766E]"
                  >
                    No tickets found in this queue.
                  </td>
                </tr>
              ) : (
                filteredTickets.map((ticket) => {
                  const priority = getPriorityInfo(ticket);
                  const displayStatus = getDisplayStatus(ticket);

                  return (
                    <tr
                      key={ticket.ticket_id}
                      onClick={() => setSelectedTicketId(ticket.ticket_id)}
                      className="cursor-pointer transition hover:bg-[#FAF7F2]"
                    >
                      <td
                        className={`px-4 ${rowPad} font-mono font-bold text-[#302722]`}
                      >
                        {ticket.ticket_id}
                      </td>
                      <td className={`px-4 ${rowPad} text-[#302722]`}>
                        {ticket.latest_order?.customer_name ?? "Customer"}
                      </td>
                      <td className={`px-4 ${rowPad} font-mono text-[#81766E]`}>
                        {ticket.customer_phone}
                      </td>
                      <td
                        className={`max-w-xs truncate px-4 ${rowPad} text-[#302722]`}
                      >
                        {ticket.message}
                      </td>
                      <td
                        className={`px-4 ${rowPad} capitalize text-[#81766E]`}
                      >
                        {ticket.channel}
                      </td>
                      <td className={`px-4 ${rowPad} text-[#81766E]`}>
                        {new Date(ticket.created_at).toLocaleDateString()}
                      </td>
                      <td className={`px-4 ${rowPad}`}>
                        <Badge tone={priority.tone}>
                          {priority.label === "Urgent" && (
                            <AlertTriangle className="h-3 w-3" />
                          )}
                          {priority.label}
                        </Badge>
                      </td>
                      <td className={`px-4 ${rowPad}`}>
                        <Badge tone={displayStatus.tone}>
                          {displayStatus.label}
                        </Badge>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
