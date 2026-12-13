"use client";

import { type ReactNode, useState } from "react";
import {
  ConsoleProvider,
  useConsole,
} from "@/components/layout/ConsoleContext";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopNav } from "@/components/layout/TopNav";
import { ToastContainer } from "@/components/ui/ToastContainer";

function ShellFrame({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { toasts, dismissToast } = useConsole();

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden bg-[#FAF7F2] text-[#302722]">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav onOpenMobileMenu={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export function ConsoleShell({ children }: { children: ReactNode }) {
  return (
    <ConsoleProvider>
      <ShellFrame>{children}</ShellFrame>
    </ConsoleProvider>
  );
}
