import { Suspense } from "react";
import { OrderManagementWorkspace } from "@/components/orders/OrderManagementWorkspace";

export default function OrdersPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-[#E7DDD2] bg-white p-6 text-sm text-[#81766E]">
          Loading Order Management...
        </div>
      }
    >
      <OrderManagementWorkspace />
    </Suspense>
  );
}
