import { Suspense } from "react";
import { SupportTicketsWorkspace } from "@/components/tickets/SupportTicketsWorkspace";

export default function TicketsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-[#E7DDD2] bg-white p-6 text-sm text-[#81766E]">
          Loading Support Tickets...
        </div>
      }
    >
      <SupportTicketsWorkspace />
    </Suspense>
  );
}
