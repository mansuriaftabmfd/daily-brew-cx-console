"use client";

import {
  BarChart3,
  Bot,
  ChevronLeft,
  ChevronRight,
  Coffee,
  LayoutDashboard,
  Package,
  Settings,
  Ticket,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useConsole } from "@/components/layout/ConsoleContext";

interface NavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
}

const WORKSPACE_ITEMS: NavItem[] = [
  { label: "Overview Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Brew Buddy AI", href: "/brew-buddy", icon: Bot },
  { label: "Order Management", href: "/orders", icon: Package },
  { label: "Support Tickets", href: "/tickets", icon: Ticket },
  { label: "AI Evaluation", href: "/evaluation", icon: BarChart3 },
];

const PREFERENCE_ITEMS: NavItem[] = [
  { label: "Settings", href: "/settings", icon: Settings },
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();
  const { settings } = useConsole();

  function renderNavGroup(title: string, items: NavItem[]) {
    return (
      <div className="space-y-1">
        {!collapsed && (
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#9A8D83]">
            {title}
          </p>
        )}
        {items.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              title={collapsed ? item.label : undefined}
              className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? "bg-[#3B2923] text-[#FAF7F2] shadow-xs ring-1 ring-white/10"
                  : "text-[#D4C8BE] hover:bg-white/8 hover:text-white"
              } ${collapsed ? "justify-center px-2" : ""}`}
            >
              <Icon
                className="h-4.5 w-4.5 shrink-0 transition"
                style={isActive ? { color: settings.brandAccent } : undefined}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </div>
    );
  }

  const sidebarContent = (
    <aside
      aria-label="Primary navigation"
      className={`flex h-full flex-col bg-[#251B17] text-[#FAF7F2] transition-all duration-200 ${
        collapsed ? "w-[74px]" : "w-64"
      }`}
    >
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
        <Link
          href="/"
          onClick={onCloseMobile}
          className={`flex items-center gap-3 ${collapsed ? "mx-auto" : ""}`}
        >
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
            style={{ backgroundColor: settings.brandAccent }}
          >
            <Coffee className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-wider text-white">
                DAILY BREW
              </p>
              <p className="text-[10px] font-semibold tracking-widest text-[#C4B4A7]">
                CX CONSOLE
              </p>
            </div>
          )}
        </Link>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-[#C4B4A7] hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>

        {!collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            className="hidden rounded-lg p-1.5 text-[#C4B4A7] hover:bg-white/10 hover:text-white lg:inline-flex"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      {collapsed && (
        <div className="hidden justify-center border-b border-white/10 py-2 lg:flex">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            className="rounded-lg p-1.5 text-[#C4B4A7] hover:bg-white/10 hover:text-white"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {renderNavGroup("Workspace", WORKSPACE_ITEMS)}
        {renderNavGroup("Preferences", PREFERENCE_ITEMS)}
      </nav>

      <div className="border-t border-white/10 p-3">
        <Link
          href="/settings"
          onClick={onCloseMobile}
          className={`flex items-center gap-3 rounded-xl bg-white/5 p-2.5 transition hover:bg-white/10 ${
            collapsed ? "justify-center" : ""
          }`}
        >
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
            style={{ backgroundColor: settings.brandAccent }}
          >
            ST
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">
                Support Team
              </p>
              <p className="truncate text-[11px] text-[#C4B4A7]">
                {settings.workspaceName}
              </p>
            </div>
          )}
        </Link>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block lg:shrink-0">{sidebarContent}</div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            onClick={onCloseMobile}
            aria-hidden="true"
            className="fixed inset-0 bg-[#251B17]/60 backdrop-blur-[1px]"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
