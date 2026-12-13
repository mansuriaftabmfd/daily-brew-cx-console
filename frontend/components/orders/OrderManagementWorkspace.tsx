"use client";

import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Package,
  Search,
  Truck,
  X,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useConsole } from "@/components/layout/ConsoleContext";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { searchOrders } from "@/lib/api";
import { DEMO_ORDERS } from "@/lib/demo-data";
import type { OrderRecord } from "@/types/cx";

type OrderFilterTab =
  | "all"
  | "packed"
  | "shipped"
  | "delivered"
  | "returned"
  | "delayed";

type SortKey = "created_at" | "order_id" | "customer_name" | "total" | "status";

const FILTER_TABS: { key: OrderFilterTab; label: string }[] = [
  { key: "all", label: "All Orders" },
  { key: "packed", label: "Packed" },
  { key: "shipped", label: "Shipped" },
  { key: "delivered", label: "Delivered" },
  { key: "returned", label: "Returned" },
  { key: "delayed", label: "Delayed" },
];

const PAGE_SIZE = 8;

export function OrderManagementWorkspace() {
  const searchParams = useSearchParams();
  const { settings, addToast } = useConsole();

  const initialQuery = searchParams.get("q") ?? "";
  const initialFilter = (searchParams.get("filter") as OrderFilterTab) ?? "all";

  const [queryInput, setQueryInput] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState<OrderFilterTab>(
    FILTER_TABS.some((t) => t.key === initialFilter) ? initialFilter : "all",
  );
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [isDemoData, setIsDemoData] = useState(false);
  const [loading, setLoading] = useState(true);

  const [sortKey, setSortKey] = useState<SortKey>("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [customerHistory, setCustomerHistory] = useState<OrderRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const fetchOrderList = useCallback(
    async (term: string) => {
      setLoading(true);
      const effectiveQuery = term.trim() || "DB";
      try {
        const res = await searchOrders(effectiveQuery);
        setOrders(res.orders);
        setIsDemoData(false);
        setPage(1);
      } catch {
        const qLower = term.trim().toLowerCase();
        const demoFiltered = qLower
          ? DEMO_ORDERS.filter(
              (o) =>
                o.order_id.toLowerCase().includes(qLower) ||
                o.customer_phone.toLowerCase().includes(qLower) ||
                o.awb.toLowerCase().includes(qLower) ||
                o.customer_name.toLowerCase().includes(qLower),
            )
          : DEMO_ORDERS;
        setOrders(demoFiltered);
        setIsDemoData(true);
        setPage(1);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    setQueryInput(initialQuery);
    void fetchOrderList(initialQuery);
  }, [fetchOrderList, initialQuery]);

  useEffect(() => {
    if (FILTER_TABS.some((t) => t.key === initialFilter)) {
      setActiveFilter(initialFilter);
    }
  }, [initialFilter]);

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void fetchOrderList(queryInput);
  }

  function handleToggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "created_at" || key === "total" ? "desc" : "asc");
    }
  }

  async function openOrderDrawer(order: OrderRecord) {
    setSelectedOrder(order);
    setHistoryLoading(true);
    try {
      const res = await searchOrders(order.customer_phone);
      setCustomerHistory(res.orders);
    } catch {
      setCustomerHistory(
        DEMO_ORDERS.filter((o) => o.customer_phone === order.customer_phone),
      );
    } finally {
      setHistoryLoading(false);
    }
  }

  const filteredAndSorted = useMemo(() => {
    const filtered = orders.filter((order) => {
      if (activeFilter === "all") {
        return true;
      }
      if (activeFilter === "delayed") {
        return order.is_delayed_shipment;
      }
      return order.status.toLowerCase() === activeFilter;
    });

    return [...filtered].sort((a, b) => {
      let comparison = 0;
      if (sortKey === "created_at") {
        comparison =
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      } else if (sortKey === "total") {
        comparison = a.total - b.total;
      } else {
        comparison = String(a[sortKey]).localeCompare(String(b[sortKey]));
      }
      return sortDir === "asc" ? comparison : -comparison;
    });
  }, [activeFilter, orders, sortDir, sortKey]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAndSorted.length / PAGE_SIZE),
  );
  const currentPage = Math.min(page, totalPages);
  const pagedOrders = filteredAndSorted.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const rowPad = settings.compactTables ? "py-2" : "py-3.5";

  return (
    <div className="space-y-5">
      {/* Header & Search */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-[#302722]">
                Order Management
              </h2>
              {isDemoData ? (
                <Badge tone="warning">DEMO DATA (Backend Offline)</Badge>
              ) : (
                <Badge tone="success">Live SQLite Orders</Badge>
              )}
            </div>
            <p className="mt-1 text-xs text-[#81766E]">
              Look up customer orders by Order ID, Phone Number, or courier AWB.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="mt-4 flex flex-col gap-2.5 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#81766E]" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Search by Order ID, Phone Number or AWB..."
              aria-label="Search by Order ID, Phone Number or AWB"
              className="w-full rounded-xl border border-[#E7DDD2] bg-[#FAF7F2] py-2.5 pl-10 pr-4 text-sm text-[#302722] placeholder:text-[#81766E] focus:border-[#B77945] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-50"
            style={{ backgroundColor: settings.brandAccent }}
          >
            {loading ? "Searching..." : "Search"}
          </button>
          {queryInput && (
            <button
              type="button"
              onClick={() => {
                setQueryInput("");
                void fetchOrderList("");
              }}
              className="rounded-xl border border-[#E7DDD2] bg-white px-4 py-2.5 text-sm font-medium text-[#302722] hover:bg-[#FAF7F2]"
            >
              Reset
            </button>
          )}
        </form>

        {/* Filter Tabs */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#F0E8DF] pt-4">
          {FILTER_TABS.map((tab) => {
            const isActive = activeFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setActiveFilter(tab.key);
                  setPage(1);
                }}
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

      {/* Orders Data Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#E7DDD2] bg-[#FAF7F2] text-[#81766E]">
                <th className="px-4 py-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => handleToggleSort("order_id")}
                    className="inline-flex items-center gap-1 hover:text-[#302722]"
                  >
                    Order ID <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => handleToggleSort("customer_name")}
                    className="inline-flex items-center gap-1 hover:text-[#302722]"
                  >
                    Customer <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 font-semibold">Phone</th>
                <th className="px-4 py-3 font-semibold">Product</th>
                <th className="px-4 py-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => handleToggleSort("created_at")}
                    className="inline-flex items-center gap-1 hover:text-[#302722]"
                  >
                    Order Date <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => handleToggleSort("status")}
                    className="inline-flex items-center gap-1 hover:text-[#302722]"
                  >
                    Status <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 font-semibold">Courier</th>
                <th className="px-4 py-3 font-semibold">AWB</th>
                <th className="px-4 py-3 text-right font-semibold">
                  <button
                    type="button"
                    onClick={() => handleToggleSort("total")}
                    className="inline-flex items-center gap-1 hover:text-[#302722]"
                  >
                    Total <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E8DF]">
              {loading ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-4 py-8 text-center text-sm text-[#81766E]"
                  >
                    Loading orders...
                  </td>
                </tr>
              ) : pagedOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-4 py-8 text-center text-sm text-[#81766E]"
                  >
                    No orders match your current search or filter.
                  </td>
                </tr>
              ) : (
                pagedOrders.map((order) => (
                  <tr
                    key={order.order_id}
                    className="transition hover:bg-[#FAF7F2]/80"
                  >
                    <td
                      className={`px-4 ${rowPad} font-mono font-semibold text-[#302722]`}
                    >
                      {order.order_id}
                    </td>
                    <td className={`px-4 ${rowPad} text-[#302722]`}>
                      {order.customer_name}
                    </td>
                    <td className={`px-4 ${rowPad} font-mono text-[#81766E]`}>
                      {order.customer_phone}
                    </td>
                    <td className={`px-4 ${rowPad} text-[#302722]`}>
                      {order.items}
                    </td>
                    <td className={`px-4 ${rowPad} text-[#81766E]`}>
                      {new Date(order.created_at).toLocaleDateString()}
                    </td>
                    <td className={`px-4 ${rowPad}`}>
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge
                          tone={
                            order.status === "delivered"
                              ? "success"
                              : order.status === "returned"
                                ? "danger"
                                : order.status === "packed"
                                  ? "warning"
                                  : "accent"
                          }
                        >
                          <span className="capitalize">{order.status}</span>
                        </Badge>
                        {order.is_delayed_shipment && (
                          <Badge tone="danger">Delayed</Badge>
                        )}
                      </div>
                    </td>
                    <td className={`px-4 ${rowPad} text-[#81766E]`}>
                      {order.courier || "—"}
                    </td>
                    <td className={`px-4 ${rowPad} font-mono text-[#81766E]`}>
                      {order.awb || "—"}
                    </td>
                    <td
                      className={`px-4 ${rowPad} text-right font-semibold text-[#302722]`}
                    >
                      ₹{order.total}
                    </td>
                    <td className={`px-4 ${rowPad} text-right`}>
                      <button
                        type="button"
                        onClick={() => void openOrderDrawer(order)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E7DDD2] bg-white px-2.5 py-1 text-xs font-medium text-[#302722] hover:bg-[#F0E8DF]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-col items-center justify-between gap-3 border-t border-[#F0E8DF] px-4 py-3 text-xs text-[#81766E] sm:flex-row">
          <span>
            Showing{" "}
            <strong className="text-[#302722]">
              {filteredAndSorted.length === 0
                ? 0
                : (currentPage - 1) * PAGE_SIZE + 1}
              –{Math.min(currentPage * PAGE_SIZE, filteredAndSorted.length)}
            </strong>{" "}
            of <strong className="text-[#302722]">{filteredAndSorted.length}</strong>{" "}
            orders
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E7DDD2] bg-white px-2.5 py-1.5 font-medium text-[#302722] hover:bg-[#FAF7F2] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <span className="px-2 font-medium text-[#302722]">
              Page {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E7DDD2] bg-white px-2.5 py-1.5 font-medium text-[#302722] hover:bg-[#FAF7F2] disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </Card>

      {/* Order Details Slide-Over Drawer */}
      {selectedOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-drawer-title"
          className="fixed inset-0 z-50 flex justify-end bg-[#251B17]/45 backdrop-blur-[1px]"
        >
          <div className="flex h-full w-full max-w-lg flex-col border-l border-[#E7DDD2] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E7DDD2] px-5 py-4">
              <div>
                <p className="text-xs font-medium text-[#81766E]">
                  Order Details
                </p>
                <h3
                  id="order-drawer-title"
                  className="font-mono text-lg font-bold text-[#302722]"
                >
                  {selectedOrder.order_id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order details drawer"
                className="rounded-lg p-1.5 text-[#81766E] hover:bg-[#F0E8DF]"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5 text-sm">
              {selectedOrder.is_delayed_shipment && (
                <div className="flex items-start gap-2.5 rounded-xl border border-[#D9534F]/35 bg-[#D9534F]/10 p-3.5 text-xs text-[#9C2A27]">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">
                      Delayed Shipment Alert (&gt; 7 days)
                    </p>
                    <p className="mt-0.5">
                      Order was shipped more than 7 days ago and is still not
                      marked delivered.
                    </p>
                  </div>
                </div>
              )}

              {/* Shipment Details */}
              <div className="rounded-2xl border border-[#E7DDD2] bg-[#FAF7F2] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#81766E]">
                  <Truck className="h-3.5 w-3.5" />
                  Shipment &amp; Item Details
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-[#81766E]">Customer</dt>
                    <dd className="mt-0.5 font-semibold text-[#302722]">
                      {selectedOrder.customer_name}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#81766E]">Phone</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-[#302722]">
                      {selectedOrder.customer_phone}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#81766E]">Items</dt>
                    <dd className="mt-0.5 font-semibold text-[#302722]">
                      {selectedOrder.items}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#81766E]">Order Total</dt>
                    <dd className="mt-0.5 font-semibold text-[#302722]">
                      ₹{selectedOrder.total}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#81766E]">Courier</dt>
                    <dd className="mt-0.5 font-semibold text-[#302722]">
                      {selectedOrder.courier || "Pending dispatch"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#81766E]">AWB / Tracking</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-[#302722]">
                      {selectedOrder.awb || "Not assigned"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#81766E]">PIN Code</dt>
                    <dd className="mt-0.5 font-mono text-[#302722]">
                      {selectedOrder.pincode}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#81766E]">Created</dt>
                    <dd className="mt-0.5 text-[#302722]">
                      {new Date(selectedOrder.created_at).toLocaleString()}
                    </dd>
                  </div>
                </dl>

                {selectedOrder.awb && (
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(selectedOrder.awb);
                      addToast(
                        "AWB copied",
                        `Copied ${selectedOrder.awb} to clipboard.`,
                        "success",
                      );
                    }}
                    className="mt-3 rounded-lg border border-[#E7DDD2] bg-white px-3 py-1.5 text-xs font-medium text-[#302722] hover:bg-[#F0E8DF]"
                  >
                    Copy AWB Number
                  </button>
                )}
              </div>

              {/* Customer Order History */}
              <div>
                <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#81766E]">
                  <Package className="h-3.5 w-3.5" />
                  Customer Order History ({customerHistory.length})
                </div>

                {historyLoading ? (
                  <p className="text-xs text-[#81766E]">
                    Loading customer history...
                  </p>
                ) : (
                  <div className="space-y-2">
                    {customerHistory.map((hist) => (
                      <div
                        key={hist.order_id}
                        className="flex items-center justify-between rounded-xl border border-[#E7DDD2] bg-white p-3 text-xs"
                      >
                        <div>
                          <p className="font-mono font-bold text-[#302722]">
                            {hist.order_id}
                          </p>
                          <p className="text-[#81766E]">
                            {hist.items} ·{" "}
                            {new Date(hist.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="text-right">
                          <Badge
                            tone={
                              hist.status === "delivered"
                                ? "success"
                                : hist.status === "returned"
                                  ? "danger"
                                  : "accent"
                            }
                          >
                            <span className="capitalize">{hist.status}</span>
                          </Badge>
                          <p className="mt-1 font-semibold text-[#302722]">
                            ₹{hist.total}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
