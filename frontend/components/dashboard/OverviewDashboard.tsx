"use client";

import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Clock,
  Package,
  RefreshCw,
  Ticket,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useConsole } from "@/components/layout/ConsoleContext";
import { Badge } from "@/components/ui/Badge";
import { Card, CardHeader } from "@/components/ui/Card";
import { fetchTickets, searchOrders } from "@/lib/api";
import { DEMO_ORDERS, DEMO_STATS, DEMO_TICKETS } from "@/lib/demo-data";
import type {
  DashboardStats,
  OrderRecord,
  TicketWithContext,
} from "@/types/cx";

const STATUS_COLORS: Record<string, string> = {
  packed: "#D99A32",
  shipped: "#B77945",
  delivered: "#26845B",
  returned: "#D9534F",
};

export function OverviewDashboard() {
  const { backendState, refreshHealth, settings } = useConsole();

  const [isDemoData, setIsDemoData] = useState(true);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats>(DEMO_STATS);
  const [orders, setOrders] = useState<OrderRecord[]>(DEMO_ORDERS);
  const [tickets, setTickets] = useState<TicketWithContext[]>(DEMO_TICKETS);
  const [activityWindow, setActivityWindow] = useState<"7d" | "all">("7d");

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const [ticketsRes, ordersRes] = await Promise.all([
        fetchTickets("all"),
        searchOrders("DB"),
      ]);
      setStats(ticketsRes.stats);
      setTickets(ticketsRes.tickets);
      setOrders(ordersRes.orders);
      setIsDemoData(false);
    } catch {
      setStats(DEMO_STATS);
      setTickets(DEMO_TICKETS);
      setOrders(DEMO_ORDERS);
      setIsDemoData(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  const statusChartData = useMemo(() => {
    const counts: Record<string, number> = {
      packed: 0,
      shipped: 0,
      delivered: 0,
      returned: 0,
    };
    for (const order of orders) {
      const key = order.status.toLowerCase();
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return Object.entries(counts).map(([name, value]) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1),
      rawKey: name,
      value,
    }));
  }, [orders]);

  const weeklyActivityData = useMemo(() => {
    const dayBuckets = new Map<string, number>();
    const sorted = [...orders].sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    );
    const sliceSource = activityWindow === "7d" ? sorted.slice(-25) : sorted;
    for (const order of sliceSource) {
      const d = new Date(order.created_at);
      const label = d.toLocaleDateString("en-IN", {
        month: "short",
        day: "numeric",
      });
      dayBuckets.set(label, (dayBuckets.get(label) ?? 0) + 1);
    }
    return Array.from(dayBuckets.entries())
      .slice(-7)
      .map(([day, count]) => ({ day, orders: count }));
  }, [activityWindow, orders]);

  const recentOrders = useMemo(() => orders.slice(0, 5), [orders]);
  const recentTickets = useMemo(() => tickets.slice(0, 4), [tickets]);
  const criticalAlerts = useMemo(
    () =>
      tickets
        .filter((t) => t.is_delayed_shipment || t.has_multiple_open_tickets)
        .slice(0, 4),
    [tickets],
  );

  const kpiCards = [
    {
      label: "Total Orders",
      value: stats.total_orders,
      href: "/orders",
      icon: Package,
      tone: "espresso" as const,
      hint: "View order management",
    },
    {
      label: "Open Support Tickets",
      value: stats.open_tickets,
      href: "/tickets?filter=open",
      icon: Ticket,
      tone: "accent" as const,
      hint: "Open triage queue",
    },
    {
      label: "Delayed Shipments",
      value: stats.delayed_shipments,
      href: "/orders?filter=delayed",
      icon: Clock,
      tone: "danger" as const,
      hint: "Shipped > 7 days",
    },
    {
      label: "Multiple Open Tickets",
      value: stats.multi_ticket_customers,
      href: "/tickets?filter=multi",
      icon: Users,
      tone: "warning" as const,
      hint: "Customers needing priority",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#E7DDD2] bg-white p-5 shadow-[0_1px_3px_rgba(37,27,23,0.05)] sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold tracking-tight text-[#302722] sm:text-2xl">
              Good morning, Support Team
            </h2>
            {isDemoData ? (
              <Badge tone="warning">DEMO DATA (Backend Offline)</Badge>
            ) : (
              <Badge tone="success">Live SQLite Data</Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-[#81766E]">
            Here is your Daily Brew customer experience overview.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void refreshHealth();
              void loadDashboardData();
            }}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E7DDD2] bg-[#FAF7F2] px-3.5 py-2 text-xs font-semibold text-[#302722] transition hover:bg-[#F0E8DF] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Refresh Data
          </button>

          <Link
            href="/brew-buddy"
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white transition hover:opacity-95"
            style={{ backgroundColor: settings.brandAccent }}
          >
            <Bot className="h-3.5 w-3.5" />
            Open Brew Buddy AI
          </Link>
        </div>
      </div>

      {/* Backend Offline Notice */}
      {backendState === "disconnected" && (
        <div className="flex flex-col gap-2 rounded-2xl border border-[#D99A32]/40 bg-[#D99A32]/10 p-4 text-xs text-[#6E4A0D] sm:flex-row sm:items-center sm:justify-between">
          <div>
            <strong>Backend API disconnected:</strong> Showing clearly labelled{" "}
            <strong>DEMO DATA</strong>. Start FastAPI at{" "}
            <code className="rounded bg-white/70 px-1.5 py-0.5 font-mono">
              127.0.0.1:8000
            </code>{" "}
            to inspect live SQLite orders and tickets.
          </div>
          <button
            type="button"
            onClick={() => {
              void refreshHealth();
              void loadDashboardData();
            }}
            className="shrink-0 rounded-lg border border-[#D99A32]/50 bg-white px-3 py-1.5 font-semibold text-[#302722] hover:bg-[#FAF7F2]"
          >
            Retry Connection
          </button>
        </div>
      )}

      {/* 4 Clickable KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link
              key={kpi.label}
              href={kpi.href}
              className="group rounded-2xl border border-[#E7DDD2] bg-white p-5 shadow-[0_1px_3px_rgba(37,27,23,0.05)] transition hover:-translate-y-0.5 hover:border-[#B77945]/50 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#81766E]">
                    {kpi.label}
                  </p>
                  <p className="mt-2 text-2xl font-bold tracking-tight text-[#302722]">
                    {kpi.value}
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0E8DF] text-[#3B2923] transition group-hover:bg-[#3B2923] group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="text-[#81766E]">{kpi.hint}</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#B77945] transition group-hover:translate-x-0.5" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader
            title="Order Status Distribution"
            subtitle={
              isDemoData
                ? "DEMO DATA sample breakdown"
                : `Sample of ${orders.length} loaded SQLite orders`
            }
          />
          <div className="h-64 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusChartData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                >
                  {statusChartData.map((entry) => (
                    <Cell
                      key={entry.rawKey}
                      fill={STATUS_COLORS[entry.rawKey] ?? "#81766E"}
                    />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-3 border-t border-[#F0E8DF] px-4 py-3 text-xs">
            {statusChartData.map((entry) => (
              <span
                key={entry.rawKey}
                className="inline-flex items-center gap-1.5 text-[#302722]"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{
                    backgroundColor: STATUS_COLORS[entry.rawKey] ?? "#81766E",
                  }}
                />
                {entry.name}: <strong>{entry.value}</strong>
              </span>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader
            title="Weekly Order Activity"
            subtitle={
              isDemoData ? "DEMO DATA daily volume" : "Orders grouped by date"
            }
            action={
              <div className="inline-flex rounded-xl border border-[#E7DDD2] bg-[#FAF7F2] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setActivityWindow("7d")}
                  className={`rounded-lg px-2.5 py-1 font-medium ${
                    activityWindow === "7d"
                      ? "bg-[#3B2923] text-white"
                      : "text-[#81766E] hover:text-[#302722]"
                  }`}
                >
                  Recent
                </button>
                <button
                  type="button"
                  onClick={() => setActivityWindow("all")}
                  className={`rounded-lg px-2.5 py-1 font-medium ${
                    activityWindow === "all"
                      ? "bg-[#3B2923] text-white"
                      : "text-[#81766E] hover:text-[#302722]"
                  }`}
                >
                  All Loaded
                </button>
              </div>
            }
          />
          <div className="h-72 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyActivityData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F0E8DF" />
                <XAxis
                  dataKey="day"
                  tick={{ fill: "#81766E", fontSize: 11 }}
                  axisLine={{ stroke: "#E7DDD2" }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#81766E", fontSize: 11 }}
                  axisLine={{ stroke: "#E7DDD2" }}
                />
                <Tooltip />
                <Bar
                  dataKey="orders"
                  fill={settings.brandAccent}
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Bottom Operational Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent Orders */}
        <Card className="lg:col-span-7">
          <CardHeader
            title="Recent Orders"
            subtitle={isDemoData ? "DEMO DATA preview" : "Latest matched orders"}
            action={
              <Link
                href="/orders"
                className="text-xs font-semibold text-[#B77945] hover:underline"
              >
                View all orders
              </Link>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#F0E8DF] bg-[#FAF7F2] text-[#81766E]">
                  <th className="px-4 py-2.5 font-semibold">Order ID</th>
                  <th className="px-4 py-2.5 font-semibold">Customer</th>
                  <th className="px-4 py-2.5 font-semibold">Product</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 text-right font-semibold">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E8DF]">
                {recentOrders.map((order) => (
                  <tr key={order.order_id} className="hover:bg-[#FAF7F2]/60">
                    <td className="px-4 py-3 font-mono font-semibold text-[#302722]">
                      {order.order_id}
                    </td>
                    <td className="px-4 py-3 text-[#302722]">
                      {order.customer_name}
                    </td>
                    <td className="px-4 py-3 text-[#81766E]">{order.items}</td>
                    <td className="px-4 py-3">
                      <Badge
                        tone={
                          order.status === "delivered"
                            ? "success"
                            : order.status === "returned"
                              ? "danger"
                              : order.is_delayed_shipment
                                ? "warning"
                                : "accent"
                        }
                      >
                        <span className="capitalize">{order.status}</span>
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-[#302722]">
                      ₹{order.total}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Critical Alerts + Quick Actions + Recent Tickets */}
        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader
              title="Critical Alerts"
              subtitle="Delayed shipments & repeat open tickets"
            />
            <div className="space-y-2.5 p-4">
              {criticalAlerts.length === 0 ? (
                <p className="text-xs text-[#81766E]">
                  No critical SLA alerts right now.
                </p>
              ) : (
                criticalAlerts.map((alert) => (
                  <Link
                    key={alert.ticket_id}
                    href={`/tickets?ticket=${encodeURIComponent(alert.ticket_id)}`}
                    className="flex items-start gap-3 rounded-xl border border-[#E7DDD2] bg-[#FAF7F2] p-3 transition hover:border-[#B77945]/60"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D9534F]" />
                    <div className="min-w-0 flex-1 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-bold text-[#302722]">
                          {alert.ticket_id}
                        </span>
                        {alert.is_delayed_shipment && (
                          <Badge tone="danger">Shipped &gt; 7d</Badge>
                        )}
                        {alert.has_multiple_open_tickets && (
                          <Badge tone="warning">
                            {alert.open_ticket_count} Open Tickets
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1 truncate text-[#81766E]">
                        {alert.message}
                      </p>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Recent Support Tickets"
              action={
                <Link
                  href="/tickets"
                  className="text-xs font-semibold text-[#B77945] hover:underline"
                >
                  Open workspace
                </Link>
              }
            />
            <div className="divide-y divide-[#F0E8DF]">
              {recentTickets.map((ticket) => (
                <Link
                  key={ticket.ticket_id}
                  href={`/tickets?ticket=${encodeURIComponent(ticket.ticket_id)}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-xs transition hover:bg-[#FAF7F2]"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#302722]">
                      <span className="font-mono">{ticket.ticket_id}</span> ·{" "}
                      {ticket.customer_phone}
                    </p>
                    <p className="truncate text-[#81766E]">{ticket.message}</p>
                  </div>
                  <Badge
                    tone={ticket.status === "open" ? "warning" : "success"}
                  >
                    <span className="capitalize">{ticket.status}</span>
                  </Badge>
                </Link>
              ))}
            </div>
          </Card>

          <Card className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#81766E]">
              Quick Actions
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link
                href="/orders?filter=delayed"
                className="rounded-xl border border-[#E7DDD2] bg-[#FAF7F2] px-3 py-2 text-center text-xs font-semibold text-[#302722] transition hover:bg-[#F0E8DF]"
              >
                Check Delayed Orders
              </Link>
              <Link
                href="/tickets?filter=multi"
                className="rounded-xl border border-[#E7DDD2] bg-[#FAF7F2] px-3 py-2 text-center text-xs font-semibold text-[#302722] transition hover:bg-[#F0E8DF]"
              >
                Multi-Ticket Queue
              </Link>
              <Link
                href="/brew-buddy"
                className="rounded-xl border border-[#E7DDD2] bg-[#FAF7F2] px-3 py-2 text-center text-xs font-semibold text-[#302722] transition hover:bg-[#F0E8DF]"
              >
                Ask Brew Buddy
              </Link>
              <Link
                href="/evaluation"
                className="rounded-xl border border-[#E7DDD2] bg-[#FAF7F2] px-3 py-2 text-center text-xs font-semibold text-[#302722] transition hover:bg-[#F0E8DF]"
              >
                AI Eval Benchmark
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
