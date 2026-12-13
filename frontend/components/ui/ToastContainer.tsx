"use client";

import { CheckCircle2, Info, X, XCircle } from "lucide-react";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: "success" | "error" | "info";
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="flex items-start gap-3 rounded-xl border border-[#E7DDD2] bg-white p-3.5 shadow-lg"
        >
          {toast.tone === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#26845B]" />
          ) : toast.tone === "error" ? (
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D9534F]" />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#B77945]" />
          )}

          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[#302722]">{toast.title}</p>
            {toast.description && (
              <p className="mt-0.5 text-xs text-[#81766E]">
                {toast.description}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
            className="rounded-md p-1 text-[#81766E] hover:bg-[#F0E8DF] hover:text-[#302722]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
