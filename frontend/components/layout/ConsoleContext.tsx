"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { ToastItem } from "@/components/ui/ToastContainer";
import { fetchHealthStatus } from "@/lib/api";
import type {
  ChatMessage,
  ChatMode,
  ConsoleSettings,
  ConversationThread,
  GroqAuthStatus,
} from "@/types/cx";
import type { ConnectionState, HealthResponse } from "@/types/health";

export interface NotificationEntry {
  id: string;
  title: string;
  detail: string;
  read: boolean;
  tone: "warning" | "danger" | "info";
}

const DEFAULT_SETTINGS: ConsoleSettings = {
  workspaceName: "Daily Brew India CX",
  supportEmail: "support@dailybrew.in",
  autoRefreshHealth: true,
  soundAlerts: false,
  delayedShipmentAlerts: true,
  multiTicketAlerts: true,
  compactTables: false,
  reduceMotion: false,
  brandAccent: "#B77945",
};

const SETTINGS_STORAGE_KEY = "daily_brew_cx_settings_v1";
const CHAT_STORAGE_KEY = "daily_brew_cx_chat_v1";

function formatClientTime(): string {
  return new Date().toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function createInitialThread(): ConversationThread {
  return {
    id: "conv-initial",
    title: "New Support Chat",
    updatedAt: "Ready",
    messages: [],
  };
}

interface ConsoleContextValue {
  backendState: ConnectionState;
  health: HealthResponse | null;
  backendError: string | null;
  refreshHealth: () => Promise<void>;
  groqStatus: GroqAuthStatus;
  groqErrorDetail: string | null;
  setGroqStatusState: (status: GroqAuthStatus, detail?: string | null) => void;
  settings: ConsoleSettings;
  updateSettings: (patch: Partial<ConsoleSettings>) => void;
  resetSettings: () => void;
  toasts: ToastItem[];
  addToast: (
    title: string,
    description?: string,
    tone?: "success" | "error" | "info",
  ) => void;
  dismissToast: (id: string) => void;
  notifications: NotificationEntry[];
  markAllNotificationsRead: () => void;
  chatThreads: ConversationThread[];
  activeChatThreadId: string;
  setActiveChatThreadId: (id: string) => void;
  chatMode: ChatMode;
  setChatMode: (mode: ChatMode) => void;
  createChatThread: () => void;
  deleteChatThread: (threadId: string) => void;
  appendChatMessage: (
    threadId: string,
    msg: ChatMessage,
    newTitle?: string,
  ) => void;
}

const ConsoleContext = createContext<ConsoleContextValue | null>(null);

export function ConsoleProvider({ children }: { children: ReactNode }) {
  const [backendState, setBackendState] = useState<ConnectionState>("loading");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [backendError, setBackendError] = useState<string | null>(null);

  const [groqStatus, setGroqStatus] = useState<GroqAuthStatus>("not_checked");
  const [groqErrorDetail, setGroqErrorDetail] = useState<string | null>(null);

  const [settings, setSettings] = useState<ConsoleSettings>(DEFAULT_SETTINGS);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationEntry[]>([
    {
      id: "notif-preview",
      title: "Development Preview Mode",
      detail:
        "Live SQLite orders & tickets connect when FastAPI is running; Groq eval requires GROQ_API_KEY in backend/.env.",
      read: false,
      tone: "info",
    },
  ]);

  const [chatThreads, setChatThreads] = useState<ConversationThread[]>(() => [
    createInitialThread(),
  ]);
  const [activeChatThreadId, setActiveChatThreadId] =
    useState<string>("conv-initial");
  const [chatMode, setChatMode] = useState<ChatMode>("assistant");

  useEffect(() => {
    try {
      const savedChat = window.sessionStorage.getItem(CHAT_STORAGE_KEY);
      if (savedChat) {
        const parsed = JSON.parse(savedChat) as {
          threads?: ConversationThread[];
          activeId?: string;
          mode?: ChatMode;
        };
        if (Array.isArray(parsed.threads) && parsed.threads.length > 0) {
          setChatThreads(parsed.threads);
          setActiveChatThreadId(parsed.activeId || parsed.threads[0].id);
        }
        if (parsed.mode === "assistant" || parsed.mode === "baseline") {
          setChatMode(parsed.mode);
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        CHAT_STORAGE_KEY,
        JSON.stringify({
          threads: chatThreads,
          activeId: activeChatThreadId,
          mode: chatMode,
        }),
      );
    } catch {
      // Ignore storage write errors
    }
  }, [activeChatThreadId, chatMode, chatThreads]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<ConsoleSettings>;
        setSettings((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  useEffect(() => {
    document.documentElement.style.setProperty(
      "--db-accent",
      settings.brandAccent,
    );
    document.documentElement.classList.toggle(
      "reduce-motion",
      settings.reduceMotion,
    );
  }, [settings.brandAccent, settings.reduceMotion]);

  const refreshHealth = useCallback(async () => {
    setBackendState("loading");
    setBackendError(null);
    try {
      const data = await fetchHealthStatus();
      setHealth(data);
      setBackendState("connected");
    } catch (err) {
      setHealth(null);
      setBackendState("disconnected");
      setBackendError(
        err instanceof Error ? err.message : "Backend API unreachable.",
      );
    }
  }, []);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  useEffect(() => {
    if (!settings.autoRefreshHealth) {
      return;
    }
    const timer = window.setInterval(() => {
      void refreshHealth();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [refreshHealth, settings.autoRefreshHealth]);

  const setGroqStatusState = useCallback(
    (status: GroqAuthStatus, detail: string | null = null) => {
      setGroqStatus(status);
      setGroqErrorDetail(detail);
    },
    [],
  );

  const updateSettings = useCallback((patch: Partial<ConsoleSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    try {
      window.localStorage.removeItem(SETTINGS_STORAGE_KEY);
    } catch {
      // Ignore storage removal errors
    }
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const addToast = useCallback(
    (
      title: string,
      description?: string,
      tone: "success" | "error" | "info" = "info",
    ) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, title, description, tone }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4200);
    },
    [dismissToast],
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
  }, []);

  const createChatThread = useCallback(() => {
    const fresh: ConversationThread = {
      id: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: "New Support Chat",
      updatedAt: formatClientTime(),
      messages: [],
    };
    setChatThreads((prev) => [fresh, ...prev]);
    setActiveChatThreadId(fresh.id);
  }, []);

  const deleteChatThread = useCallback(
    (threadId: string) => {
      setChatThreads((prev) => {
        const remaining = prev.filter((t) => t.id !== threadId);
        if (remaining.length === 0) {
          const fresh: ConversationThread = {
            id: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: "New Support Chat",
            updatedAt: formatClientTime(),
            messages: [],
          };
          setActiveChatThreadId(fresh.id);
          return [fresh];
        }
        if (activeChatThreadId === threadId) {
          setActiveChatThreadId(remaining[0].id);
        }
        return remaining;
      });
    },
    [activeChatThreadId],
  );

  const appendChatMessage = useCallback(
    (threadId: string, msg: ChatMessage, newTitle?: string) => {
      setChatThreads((prev) =>
        prev.map((thread) =>
          thread.id === threadId
            ? {
                ...thread,
                title: newTitle ?? thread.title,
                updatedAt: formatClientTime(),
                messages: [...thread.messages, msg],
              }
            : thread,
        ),
      );
    },
    [],
  );

  return (
    <ConsoleContext.Provider
      value={{
        backendState,
        health,
        backendError,
        refreshHealth,
        groqStatus,
        groqErrorDetail,
        setGroqStatusState,
        settings,
        updateSettings,
        resetSettings,
        toasts,
        addToast,
        dismissToast,
        notifications,
        markAllNotificationsRead,
        chatThreads,
        activeChatThreadId,
        setActiveChatThreadId,
        chatMode,
        setChatMode,
        createChatThread,
        deleteChatThread,
        appendChatMessage,
      }}
    >
      {children}
    </ConsoleContext.Provider>
  );
}

export function useConsole(): ConsoleContextValue {
  const ctx = useContext(ConsoleContext);
  if (!ctx) {
    throw new Error("useConsole must be used inside ConsoleProvider");
  }
  return ctx;
}
