"use client";

import {
  AlertCircle,
  BookOpen,
  Bot,
  MessageSquarePlus,
  Send,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { useConsole } from "@/components/layout/ConsoleContext";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ApiRequestError, askBaseline, askBrewBuddy } from "@/lib/api";
import type { ChatMessage } from "@/types/cx";

const SUGGESTED_QUESTIONS = [
  "How do I prepare cold brew?",
  "How long does cold brew last after opening?",
  "How much caffeine is in Daily Brew?",
  "Can I drink coffee during pregnancy?",
  "Where is my order?",
];

function formatClientTime(): string {
  return new Date().toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function BrewBuddyWorkspace() {
  const {
    groqStatus,
    setGroqStatusState,
    addToast,
    settings,
    chatThreads: threads,
    activeChatThreadId: activeThreadId,
    setActiveChatThreadId: setActiveThreadId,
    chatMode: mode,
    setChatMode: setMode,
    createChatThread: handleNewThread,
    deleteChatThread: handleDeleteThread,
    appendChatMessage: appendMessage,
  } = useConsole();

  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const activeThread =
    threads.find((t) => t.id === activeThreadId) ?? threads[0];

  useEffect(() => {
    const el = chatScrollRef.current;
    if (!el) {
      return;
    }
    el.scrollTo({
      top: el.scrollHeight,
      behavior: settings.reduceMotion ? "auto" : "smooth",
    });
  }, [activeThread?.messages.length, sending, settings.reduceMotion]);

  async function sendQuestion(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed || sending || !activeThread) {
      return;
    }

    const threadId = activeThread.id;
    const isFirstMessage = activeThread.messages.length === 0;
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      role: "user",
      content: trimmed,
      timestamp: formatClientTime(),
    };

    appendMessage(
      threadId,
      userMsg,
      isFirstMessage ? trimmed.slice(0, 36) : undefined,
    );
    setInput("");
    setSending(true);

    try {
      if (mode === "baseline") {
        const res = await askBaseline(trimmed);
        setGroqStatusState("connected", null);
        appendMessage(threadId, {
          id: `msg-${Date.now()}-a`,
          role: "assistant",
          content: res.answer,
          timestamp: formatClientTime(),
          model: res.model,
          strategy: `Full-KB Baseline (${res.kb_document_count} docs)`,
          kbSources: [`All ${res.kb_document_count} KB documents`],
          tokenUsage: res.token_usage,
          latencyMs: res.latency_ms,
        });
      } else {
        const res = await askBrewBuddy(trimmed);
        if (res.model_used !== "none") {
          setGroqStatusState("connected", null);
        }
        appendMessage(threadId, {
          id: `msg-${Date.now()}-a`,
          role: "assistant",
          content: res.answer,
          timestamp: formatClientTime(),
          model: res.model_used,
          strategy: res.strategy_used,
          retrievalMode: res.retrieval_mode,
          kbSources: res.retrieved_kb_ids,
          tokenUsage: res.token_usage,
          latencyMs: res.latency_ms,
        });
      }
    } catch (err) {
      let friendlyMessage = "Unable to reach the Brew Buddy backend endpoint.";
      if (err instanceof ApiRequestError) {
        if (err.statusCode === 503) {
          setGroqStatusState("auth_failed", err.message);
          friendlyMessage =
            "Groq authentication failed or GROQ_API_KEY is not configured in backend/.env. Configure it locally to enable LLM generation.";
        } else if (err.statusCode === 502) {
          setGroqStatusState("unavailable", err.message);
          friendlyMessage = `Upstream Groq API request failed: ${err.message}`;
        } else {
          friendlyMessage = err.message;
        }
      } else if (err instanceof Error) {
        friendlyMessage = err.message;
      }

      appendMessage(threadId, {
        id: `msg-${Date.now()}-e`,
        role: "error",
        content: friendlyMessage,
        timestamp: formatClientTime(),
      });
      addToast("Brew Buddy request failed", friendlyMessage, "error");
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendQuestion(input);
  }

  return (
    <div className="space-y-4">
      {/* Honest Status Header */}
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="accent">Development Preview</Badge>
          <Badge
            tone={
              groqStatus === "connected"
                ? "success"
                : groqStatus === "auth_failed" || groqStatus === "unavailable"
                  ? "danger"
                  : "neutral"
            }
          >
            {groqStatus === "connected"
              ? "Groq Connected"
              : groqStatus === "auth_failed"
                ? "Groq Authentication Failed"
                : groqStatus === "unavailable"
                  ? "Groq Unavailable"
                  : "Groq: Not Checked Yet"}
          </Badge>
          <span className="text-xs text-[#81766E]">
            Real API calls only — never fabricated.
          </span>
        </div>

        <div className="inline-flex rounded-xl border border-[#E7DDD2] bg-[#FAF7F2] p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => setMode("assistant")}
            className={`rounded-lg px-3 py-1.5 transition ${
              mode === "assistant"
                ? "bg-[#3B2923] text-white"
                : "text-[#81766E] hover:text-[#302722]"
            }`}
          >
            Assistant Endpoint
          </button>
          <button
            type="button"
            onClick={() => setMode("baseline")}
            className={`rounded-lg px-3 py-1.5 transition ${
              mode === "baseline"
                ? "bg-[#3B2923] text-white"
                : "text-[#81766E] hover:text-[#302722]"
            }`}
          >
            Full-KB Baseline
          </button>
        </div>
      </Card>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Conversation History Panel */}
        <Card className="flex flex-col overflow-hidden lg:col-span-3 lg:h-[calc(100vh-225px)] lg:min-h-[480px] lg:max-h-[680px]">
          <div className="flex items-center justify-between border-b border-[#F0E8DF] px-4 py-3">
            <h2 className="text-sm font-semibold text-[#302722]">
              Conversations
            </h2>
            <button
              type="button"
              onClick={handleNewThread}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E7DDD2] bg-[#FAF7F2] px-2.5 py-1 text-xs font-medium text-[#302722] hover:bg-[#F0E8DF]"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              New
            </button>
          </div>

          <div className="max-h-56 flex-1 space-y-1 overflow-y-auto p-2 lg:max-h-none">
            {threads.map((thread) => {
              const isActive = thread.id === activeThread?.id;
              return (
                <div
                  key={thread.id}
                  className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs transition ${
                    isActive
                      ? "bg-[#F0E8DF] font-semibold text-[#302722]"
                      : "text-[#81766E] hover:bg-[#FAF7F2] hover:text-[#302722]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveThreadId(thread.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate">{thread.title}</p>
                    <p className="mt-0.5 text-[10px] font-normal text-[#81766E]">
                      {thread.messages.length} msg(s) · {thread.updatedAt}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteThread(thread.id)}
                    aria-label="Delete conversation"
                    className="rounded-md p-1 text-[#81766E] opacity-70 hover:bg-white hover:text-[#D9534F] hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Main Chat Panel */}
        <Card className="flex h-[calc(100vh-225px)] min-h-[480px] max-h-[680px] flex-col overflow-hidden lg:col-span-9">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#F0E8DF] px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-xl text-white"
                style={{ backgroundColor: settings.brandAccent }}
              >
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#302722]">
                  Brew Buddy Support Assistant
                </h2>
                <p className="text-[11px] text-[#81766E]">
                  {mode === "baseline"
                    ? "Calling /api/v1/baseline/ask (Full-KB prompt)"
                    : "Calling /api/v1/assistant/ask (Router & KB retrieval)"}
                </p>
              </div>
            </div>
          </div>

          {/* Chat Thread */}
          <div
            ref={chatScrollRef}
            className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5"
          >
            {activeThread && activeThread.messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-8 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F0E8DF] text-[#3B2923]">
                  <Sparkles className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-[#302722]">
                  Ask Brew Buddy anything about Daily Brew
                </h3>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-[#81766E]">
                  Test customer support questions below. Order-status queries
                  route to a handover response directly; KB questions call the
                  configured backend LLM endpoint.
                </p>

                <div className="mt-5 flex max-w-2xl flex-wrap justify-center gap-2">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendQuestion(q)}
                      className="rounded-full border border-[#E7DDD2] bg-[#FAF7F2] px-3.5 py-1.5 text-xs font-medium text-[#302722] transition hover:border-[#B77945] hover:bg-[#F0E8DF]"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeThread?.messages.map((msg) => {
                if (msg.role === "user") {
                  return (
                    <div key={msg.id} className="flex justify-end gap-2.5">
                      <div className="max-w-[82%] rounded-2xl rounded-tr-sm bg-[#3B2923] px-4 py-3 text-sm text-[#FAF7F2] shadow-xs">
                        <p className="whitespace-pre-line">{msg.content}</p>
                        <p className="mt-1 text-right text-[10px] text-[#C4B4A7]">
                          Support Preview · {msg.timestamp}
                        </p>
                      </div>
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F0E8DF] text-[#302722]">
                        <User className="h-4 w-4" />
                      </div>
                    </div>
                  );
                }

                if (msg.role === "error") {
                  return (
                    <div key={msg.id} className="flex gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#D9534F]/15 text-[#D9534F]">
                        <AlertCircle className="h-4 w-4" />
                      </div>
                      <div className="max-w-[85%] rounded-2xl border border-[#D9534F]/35 bg-[#D9534F]/8 p-4 text-xs text-[#8C2623]">
                        <p className="font-semibold">
                          Could not complete AI request
                        </p>
                        <p className="mt-1 leading-relaxed">{msg.content}</p>
                        <p className="mt-1.5 text-[10px] opacity-80">
                          {msg.timestamp}
                        </p>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="flex gap-2.5">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
                      style={{ backgroundColor: settings.brandAccent }}
                    >
                      <Bot className="h-4 w-4" />
                    </div>
                    <div className="max-w-[85%] space-y-2.5 rounded-2xl rounded-tl-sm border border-[#E7DDD2] bg-[#FAF7F2] p-4 shadow-xs">
                      <p className="whitespace-pre-line text-sm leading-relaxed text-[#302722]">
                        {msg.content}
                      </p>

                      {/* Retrieved Knowledge Sources */}
                      {msg.kbSources && msg.kbSources.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#E7DDD2] pt-2.5 text-[11px]">
                          <span className="inline-flex items-center gap-1 font-semibold text-[#81766E]">
                            <BookOpen className="h-3 w-3" />
                            Sources:
                          </span>
                          {msg.kbSources.map((src) => (
                            <span
                              key={src}
                              className="rounded-md border border-[#E7DDD2] bg-white px-2 py-0.5 font-mono text-[10px] text-[#302722]"
                            >
                              {src}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Token & Telemetry Metadata */}
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#81766E]">
                        {msg.strategy && (
                          <Badge tone="neutral">{msg.strategy}</Badge>
                        )}
                        {msg.model && <span>Model: {msg.model}</span>}
                        {msg.tokenUsage && (
                          <span>
                            Tokens: {msg.tokenUsage.prompt_tokens} in /{" "}
                            {msg.tokenUsage.completion_tokens} out
                          </span>
                        )}
                        {typeof msg.latencyMs === "number" && (
                          <span>{msg.latencyMs} ms</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {sending && (
              <div className="flex items-center gap-2.5">
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-full text-white"
                  style={{ backgroundColor: settings.brandAccent }}
                >
                  <Bot className="h-4 w-4" />
                </div>
                <div className="rounded-2xl border border-[#E7DDD2] bg-[#FAF7F2] px-4 py-2.5 text-xs text-[#81766E]">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#B77945]" />
                    Brew Buddy is thinking...
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Suggested Chips Bar (when thread has messages) */}
          {activeThread && activeThread.messages.length > 0 && (
            <div className="flex flex-wrap gap-1.5 border-t border-[#F0E8DF] bg-[#FAF7F2]/60 px-4 py-2">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={sending}
                  onClick={() => void sendQuestion(q)}
                  className="rounded-full border border-[#E7DDD2] bg-white px-2.5 py-1 text-[11px] text-[#302722] hover:border-[#B77945] disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-[#E7DDD2] bg-white p-3 sm:p-4"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Brew Buddy a customer support question..."
              aria-label="Message Brew Buddy"
              className="flex-1 rounded-xl border border-[#E7DDD2] bg-[#FAF7F2] px-4 py-2.5 text-sm text-[#302722] placeholder:text-[#81766E] focus:border-[#B77945] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
              style={{ backgroundColor: settings.brandAccent }}
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}
