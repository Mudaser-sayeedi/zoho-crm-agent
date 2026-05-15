"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send,
  Loader2,
  Trash2,
  Menu,
  Sparkles,
  RefreshCw,
  Download,
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import type { ChatMessage, AgentConfig, SSEEvent, ToolCallInfo } from "@/types";
import MessageBubble from "./MessageBubble";

interface ChatInterfaceProps {
  config: AgentConfig;
  onOpenSidebar?: () => void;
}

const EXAMPLE_PROMPTS = [
  "How many deal records do I have in CRM?",
  "Create a custom module 'Client Projects' with fields for project name, start date, end date, budget, and status. Set up a blueprint: Planning → In Progress → Review → Completed.",
  "Build a workflow: when a Lead is created, auto-assign it based on territory, send a welcome email, and create follow-up tasks for day 1 and day 7.",
  "Build a Deluge function that escalates Deals stuck in 'Proposal Sent' for more than 7 days.",
];

export default function ChatInterface({
  config,
  onOpenSidebar,
}: ChatInterfaceProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [executingProposalId, setExecutingProposalId] = useState<string | null>(
    null,
  );
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isNearBottomRef = useRef(true);
  const forceScrollRef = useRef(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  // Text accumulation — flushes via rAF instead of calling setMessages per token
  const pendingTextRef = useRef("");
  const rafRef = useRef<number | null>(null);
  // Persistent AudioContext — created during user gesture, reused for chime
  const audioCtxRef = useRef<AudioContext | null>(null);
  // PWA install — show button on any HTTPS page that isn't already installed.
  // deferredPrompt is captured when Chrome fires beforeinstallprompt (requires
  // engagement on real URLs). The button always shows on HTTPS so users on
  // ngrok / production get manual instructions before engagement is met.
  type DeferredPrompt = Event & {
    prompt(): Promise<void>;
    userChoice: Promise<{ outcome: string }>;
  };
  const deferredPromptRef = useRef<DeferredPrompt | null>(null);
  const [promptReady, setPromptReady] = useState(false); // native prompt available
  const [isPwa, setIsPwa] = useState(false); // running as installed PWA
  const [isSecureCtx, setIsSecureCtx] = useState(false); // on HTTPS / localhost (client-only)
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  // â”€â”€ Smart scroll: only follow if near bottom or forced â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const scrollToBottom = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    if (isNearBottomRef.current || forceScrollRef.current) {
      el.scrollTop = el.scrollHeight; // instant, no jitter
      forceScrollRef.current = false;
    }
  }, []);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    isNearBottomRef.current =
      el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // â”€â”€ History builder â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const buildHistory = (msgs: ChatMessage[]) =>
    msgs
      .filter((m) => typeof m.content === "string" && m.content.trim())
      .map((m) => ({ role: m.role, content: m.content }));

  const updateLastMessage = useCallback(
    (updater: (prev: ChatMessage) => ChatMessage) => {
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (!last) return prev;
        return [...prev.slice(0, -1), updater(last)];
      });
    },
    [],
  );

  // Flush accumulated text tokens to state (called via rAF, not per-token)
  const flushPendingText = useCallback(() => {
    rafRef.current = null;
    if (!pendingTextRef.current) return;
    const text = pendingTextRef.current;
    pendingTextRef.current = "";
    updateLastMessage((m) => ({ ...m, content: m.content + text }));
  }, [updateLastMessage]);

  // Cancel any pending rAF on unmount
  useEffect(
    () => () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    },
    [],
  );

  // Detect if already running as installed PWA (standalone/fullscreen).
  // Detect when Chrome is ready to show the native install prompt.
  // isSecureCtx is set here (client-only) — never in JSX to avoid SSR
  // hydration mismatches that would silently suppress the Install button.
  useEffect(() => {
    setIsSecureCtx(window.isSecureContext);

    const mq = window.matchMedia("(display-mode: standalone)");
    setIsPwa(mq.matches);
    const onMqChange = (e: MediaQueryListEvent) => setIsPwa(e.matches);
    mq.addEventListener("change", onMqChange);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      deferredPromptRef.current = e as DeferredPrompt;
      setPromptReady(true);
    };
    const onInstalled = () => {
      setPromptReady(false);
      deferredPromptRef.current = null;
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      mq.removeEventListener("change", onMqChange);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  // Returns platform-specific manual install steps.
  // On Android/desktop, Chrome requires the user to have visited the site
  // at least twice with interaction before "Add to Home Screen" appears.
  const getInstallSteps = () => {
    const ua = navigator.userAgent;
    if (/iphone|ipad|ipod/i.test(ua))
      return {
        steps: [
          "Open in Safari (not Chrome)",
          'Tap Share ⬆ → "Add to Home Screen"',
        ],
        note: null,
      };
    if (/android/i.test(ua))
      return {
        steps: ['Tap Chrome menu ⋮ → "Add to Home Screen"'],
        note: 'If "Add to Home Screen" is missing, visit this page once more and interact with it — Chrome requires 2 visits before enabling install.',
      };
    return {
      steps: ["Click the install icon ⊕ in Chrome's address bar"],
      note: "If the ⊕ icon is not visible, interact with the page for a moment (type something, scroll) and it will appear.",
    };
  };

  const handleInstall = useCallback(async () => {
    if (deferredPromptRef.current) {
      // Native prompt is ready — use it directly
      await deferredPromptRef.current.prompt();
      const { outcome } = await deferredPromptRef.current.userChoice;
      if (outcome === "accepted") {
        setPromptReady(false);
        deferredPromptRef.current = null;
        setShowInstallGuide(false);
      }
    } else {
      // Engagement threshold not met yet — show manual instructions
      setShowInstallGuide((prev) => !prev);
    }
  }, []);

  // Pre-create AudioContext ~300 ms after mount so it is ready before the
  // first message. new AudioContext() can block the main thread for 1-3 s on
  // Windows/Chrome (audio hardware init). Doing it here — during idle time,
  // not inside a user-gesture handler — prevents the first-send page freeze.
  useEffect(() => {
    const id = setTimeout(() => {
      if (audioCtxRef.current) return;
      try {
        const AudioCtxClass =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        audioCtxRef.current = new AudioCtxClass();
      } catch {
        /* Web Audio not available */
      }
    }, 300);
    return () => clearTimeout(id);
  }, []);

  // ── Completion chime (Web Audio API) ────────────────────────────────────
  // AudioContext is pre-created during the send gesture (see sendMessage)
  // so it's already in a running state when the chime fires.
  const playChime = useCallback(() => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;
    ctx
      .resume()
      .then(() => {
        [523.25, 659.25, 783.99].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.frequency.value = freq;
          osc.type = "sine";
          const t = ctx.currentTime + i * 0.15;
          gain.gain.setValueAtTime(0, t);
          gain.gain.linearRampToValueAtTime(0.12, t + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
          osc.start(t);
          osc.stop(t + 0.45);
        });
      })
      .catch(() => {});
  }, []);

  // ── SSE streaming ────────────────────────────────────────────────────────
  const streamAgentResponse = useCallback(
    async (userMessages: ChatMessage[]) => {
      abortRef.current = new AbortController();

      try {
        const res = await fetch("/api/agent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: abortRef.current.signal,
          body: JSON.stringify({
            messages: buildHistory(userMessages),
            config,
          }),
        });

        if (!res.ok) {
          const err = await res
            .json()
            .catch(() => ({ error: "Unknown error" }));
          throw new Error(err.error ?? `HTTP ${res.status}`);
        }
        if (!res.body) throw new Error("No response body");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        const toolCallMap = new Map<string, ToolCallInfo>();

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const jsonStr = line.slice(6).trim();
            if (!jsonStr) continue;

            let event: SSEEvent;
            try {
              event = JSON.parse(jsonStr);
            } catch {
              continue;
            }

            switch (event.type) {
              case "text":
                // Accumulate in a ref; flush via rAF to avoid per-token
                // DOM writes that cause layout thrashing and page freezes.
                pendingTextRef.current += String(event.content ?? "");
                if (rafRef.current === null) {
                  rafRef.current = requestAnimationFrame(flushPendingText);
                }
                break;

              case "phase_change":
                updateLastMessage((m) => ({ ...m, phase: event.phase }));
                break;

              case "proposal":
                updateLastMessage((m) => ({
                  ...m,
                  proposal: event.proposal,
                  phase: "awaiting_approval",
                }));
                break;

              case "tool_call_start": {
                const callInfo: ToolCallInfo = {
                  id: event.id,
                  toolName: event.toolName,
                  arguments: event.arguments,
                  status: "running",
                  startedAt: Date.now(),
                };
                toolCallMap.set(event.id, callInfo);
                updateLastMessage((m) => ({
                  ...m,
                  toolCalls: [...(m.toolCalls ?? []), callInfo],
                }));
                break;
              }

              case "tool_call_end": {
                const existing = toolCallMap.get(event.id);
                if (existing) {
                  const updated: ToolCallInfo = {
                    ...existing,
                    result: event.result,
                    error: event.error,
                    status: event.error ? "error" : "success",
                    completedAt: Date.now(),
                  };
                  toolCallMap.set(event.id, updated);
                  updateLastMessage((m) => ({
                    ...m,
                    toolCalls: (m.toolCalls ?? []).map((tc) =>
                      tc.id === event.id ? updated : tc,
                    ),
                  }));
                }
                break;
              }

              case "error":
                updateLastMessage((m) => ({
                  ...m,
                  content: m.content + `\n\n⚠️ **Error:** ${event.message}`,
                  phase: "error",
                }));
                break;

              case "done":
                // Flush any buffered text tokens before finalising the message
                if (rafRef.current !== null) {
                  cancelAnimationFrame(rafRef.current);
                  rafRef.current = null;
                }
                if (pendingTextRef.current) {
                  const remaining = pendingTextRef.current;
                  pendingTextRef.current = "";
                  updateLastMessage((m) => ({
                    ...m,
                    content: m.content + remaining,
                  }));
                }
                updateLastMessage((m) => ({
                  ...m,
                  isStreaming: false,
                  phase:
                    m.phase === "awaiting_approval"
                      ? "awaiting_approval"
                      : "complete",
                }));
                setIsStreaming(false);
                playChime();
                return;
              // eslint-disable-next-line no-fallthrough
            }
          }
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        const message = err instanceof Error ? err.message : String(err);
        updateLastMessage((m) => ({
          ...m,
          content: m.content + `\n\n⚠️ **Connection error:** ${message}`,
          phase: "error",
          isStreaming: false,
        }));
      }
    },
    [
      config,
      updateLastMessage,
      scrollToBottom,
      setIsStreaming,
      flushPendingText,
      playChime,
    ],
  );

  // â”€â”€ Send message â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const sendMessage = useCallback(
    async (content: string) => {
      const trimmed = content.trim();
      if (!trimmed || isStreaming) return;

      forceScrollRef.current = true; // always scroll on new message
      isNearBottomRef.current = true;

      // Unlock the AudioContext during this user gesture so playChime() works
      // later. The context was pre-created in a useEffect (non-blocking);
      // resume() here is cheap — it just transitions suspended → running.
      // Fallback: if the 300 ms useEffect hasn't fired yet, create it now.
      try {
        if (!audioCtxRef.current) {
          const AudioCtxClass =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext })
              .webkitAudioContext;
          audioCtxRef.current = new AudioCtxClass();
        }
        void audioCtxRef.current.resume();
      } catch {
        /* Web Audio not available */
      }

      const userMsg: ChatMessage = {
        id: uuidv4(),
        role: "user",
        content: trimmed,
        timestamp: new Date().toISOString(),
      };
      const assistantMsg: ChatMessage = {
        id: uuidv4(),
        role: "assistant",
        content: "",
        timestamp: new Date().toISOString(),
        phase: "analyzing",
        isStreaming: true,
        toolCalls: [],
      };

      const newMessages = [...messages, userMsg, assistantMsg];
      setMessages(newMessages);
      setInputValue("");
      // Reset textarea height
      if (inputRef.current) inputRef.current.style.height = "auto";
      setIsStreaming(true);

      try {
        await streamAgentResponse([...messages, userMsg]);
      } finally {
        setIsStreaming(false);
        setExecutingProposalId(null);
      }
    },
    [messages, isStreaming, streamAgentResponse],
  );

  const handleApproveProposal = useCallback(
    async (messageId: string) => {
      const msg = messages.find((m) => m.id === messageId);
      if (!msg?.proposal) return;
      setExecutingProposalId(messageId);
      await sendMessage(
        `The proposal has been approved. Please proceed with executing all ${msg.proposal.estimatedSteps} implementation steps now. Execute each step using the available MCP tools and provide a summary when complete.`,
      );
    },
    [messages, sendMessage],
  );

  const handleRejectProposal = useCallback(
    (messageId: string) => {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId ? { ...m, phase: "error" as const } : m,
        ),
      );
      sendMessage(
        "The proposal has been rejected. Please suggest an alternative approach or revise the plan.",
      );
    },
    [sendMessage],
  );

  const clearChat = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setMessages([]);
    setExecutingProposalId(null);
  };

  const regenerate = useCallback(async () => {
    if (isStreaming || messages.length < 2) return;
    const lastMsg = messages[messages.length - 1];
    if (lastMsg.role !== "assistant") return;
    const historyMsgs = messages.slice(0, messages.length - 1);
    const newAssistant: ChatMessage = {
      id: uuidv4(),
      role: "assistant",
      content: "",
      timestamp: new Date().toISOString(),
      phase: "analyzing",
      isStreaming: true,
      toolCalls: [],
    };
    forceScrollRef.current = true;
    isNearBottomRef.current = true;
    setMessages([...historyMsgs, newAssistant]);
    setIsStreaming(true);
    try {
      await streamAgentResponse(historyMsgs);
    } finally {
      setIsStreaming(false);
      setExecutingProposalId(null);
    }
  }, [messages, isStreaming, streamAgentResponse]);

  // Regenerate any assistant message by index — truncates conversation from that point
  const handleRegenerateAt = useCallback(
    async (messageId: string) => {
      if (isStreaming) return;
      const idx = messages.findIndex((m) => m.id === messageId);
      if (idx === -1 || messages[idx].role !== "assistant") return;
      const historyMsgs = messages.slice(0, idx); // everything before this assistant turn
      const newAssistant: ChatMessage = {
        id: uuidv4(),
        role: "assistant",
        content: "",
        timestamp: new Date().toISOString(),
        phase: "analyzing",
        isStreaming: true,
        toolCalls: [],
      };
      forceScrollRef.current = true;
      isNearBottomRef.current = true;
      setMessages([...historyMsgs, newAssistant]);
      setIsStreaming(true);
      try {
        await streamAgentResponse(historyMsgs);
      } finally {
        setIsStreaming(false);
        setExecutingProposalId(null);
      }
    },
    [messages, isStreaming, streamAgentResponse],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(inputValue);
    }
  };

  return (
    <div
      className="flex flex-col h-screen overflow-hidden"
      style={{ background: "var(--c-bg)" }}
    >
      {/* â”€â”€ Header â”€â”€ */}
      <div
        className="flex items-center justify-between px-4 sm:px-6 py-3 shrink-0 backdrop-blur-sm z-10"
        style={{
          borderBottom: "1px solid var(--c-border)",
          background: "var(--c-surface)",
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          {/* Mobile hamburger */}
          <button
            onClick={onOpenSidebar}
            className="lg:hidden w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 dark:hover:text-white hover:text-gray-700 dark:hover:bg-white/10 hover:bg-black/10 transition-all shrink-0"
          >
            <Menu size={17} />
          </button>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold dark:text-gray-100 text-gray-900 truncate">
              Zoho CRM AI Agent
            </h1>
            <p className="text-xs text-gray-500 hidden sm:block truncate">
              Analyze · Propose · Execute — powered by Gemini & MCP
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0 ml-2">
          {/* Show Install button on any HTTPS page that isn't already a PWA.
              isSecureCtx is set in useEffect (never in JSX) to avoid the
              SSR hydration mismatch that would silently hide the button. */}
          {!isPwa && isSecureCtx && (
            <div className="relative">
              <button
                onClick={handleInstall}
                title={promptReady ? "Install app" : "How to install this app"}
                className="flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300 transition-colors px-2 py-1.5 rounded-lg dark:hover:bg-white/8 hover:bg-black/8"
              >
                <Download size={13} />
                <span className="hidden sm:inline">Install</span>
              </button>

              {showInstallGuide &&
                (() => {
                  const { steps, note } = getInstallSteps();
                  return (
                    <div
                      className="absolute right-0 top-full mt-2 w-72 rounded-xl p-4 shadow-xl z-50 text-xs"
                      style={{
                        background: "var(--c-surface)",
                        border: "1px solid var(--c-border)",
                      }}
                    >
                      <p className="font-semibold text-gray-200 mb-2">
                        Install this app
                      </p>
                      <ol className="space-y-1.5 text-gray-400 list-decimal list-inside">
                        {steps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                      {note && <p className="mt-3 text-amber-500/80">{note}</p>}
                      <button
                        onClick={() => setShowInstallGuide(false)}
                        className="mt-3 w-full text-center text-gray-500 hover:text-gray-300 transition-colors"
                      >
                        Dismiss
                      </button>
                    </div>
                  );
                })()}
            </div>
          )}
          {messages.length > 0 && (
            <button
              onClick={clearChat}
              className="flex items-center gap-1.5 text-xs text-gray-500 dark:hover:text-gray-300 hover:text-gray-700 transition-colors px-2 py-1.5 rounded-lg dark:hover:bg-white/8 hover:bg-black/8"
            >
              <Trash2 size={12} />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* â”€â”€ Messages â”€â”€ */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto overflow-x-hidden"
      >
        <div className="max-w-3xl mx-auto px-3 sm:px-6 py-6 space-y-1">
          {messages.length === 0 ? (
            <WelcomeScreen onSelectPrompt={sendMessage} />
          ) : (
            <AnimatePresence initial={false}>
              {messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                >
                  <MessageBubble
                    message={msg}
                    onApproveProposal={handleApproveProposal}
                    onRejectProposal={handleRejectProposal}
                    onRegenerate={!isStreaming ? handleRegenerateAt : undefined}
                    isExecutingProposal={
                      executingProposalId === msg.id && isStreaming
                    }
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          )}
          <div className="h-2" />
        </div>
      </div>

      {/* ── Regenerate button ── */}
      {messages.length >= 2 &&
        !isStreaming &&
        messages[messages.length - 1]?.role === "assistant" &&
        messages[messages.length - 1]?.phase !== "awaiting_approval" && (
          <div className="flex justify-center px-3 sm:px-6 pb-1">
            <button
              onClick={regenerate}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg text-gray-500 dark:hover:text-gray-300 hover:text-gray-700 dark:hover:bg-white/10 hover:bg-black/5 transition-all"
            >
              <RefreshCw size={11} />
              Regenerate response
            </button>
          </div>
        )}

      {/* ── Input ── */}
      <div
        className="shrink-0 px-3 sm:px-6 py-3 backdrop-blur-sm"
        style={
          {
            //   borderTop: "1px solid var(--c-border)",
            //   background: "var(--c-surface)",
          }
        }
      >
        <div
          className="relative max-w-3xl mx-auto rounded-xl transition-all duration-200"
          style={{
            background: "var(--c-card)",
            border: "1px solid var(--c-border)",
            boxShadow: "0 0 0 0 transparent",
          }}
        >
          <textarea
            ref={inputRef}
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value);
              e.target.style.height = "auto";
              e.target.style.height = `${Math.min(e.target.scrollHeight, 180)}px`;
            }}
            onKeyDown={handleKeyDown}
            placeholder="Describe a Zoho CRM requirement… (Enter to send, Shift+Enter for new line)"
            rows={2}
            disabled={isStreaming}
            style={{ height: "auto" }}
            className="w-full bg-transparent px-4 pt-3 pb-11 text-sm dark:text-gray-100 text-gray-900 dark:placeholder-gray-600 placeholder-gray-400 focus:outline-none resize-none disabled:opacity-50 disabled:cursor-not-allowed leading-relaxed"
          />
          <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between px-3 pb-2.5 pointer-events-none">
            <span className="text-xs dark:text-gray-700 text-gray-400 pointer-events-none">
              {inputValue.length > 0 ? `${inputValue.length} chars` : ""}
            </span>
            <button
              onClick={() => sendMessage(inputValue)}
              disabled={!inputValue.trim() || isStreaming}
              className="pointer-events-auto w-8 h-8 rounded-lg flex items-center justify-center text-white transition-all duration-200 disabled:opacity-35 disabled:cursor-not-allowed"
              style={{
                background:
                  inputValue.trim() && !isStreaming
                    ? "linear-gradient(135deg, #6366f1, #8b5cf6)"
                    : undefined,
                backgroundColor:
                  !inputValue.trim() || isStreaming
                    ? "rgba(99,102,241,0.25)"
                    : undefined,
              }}
              title="Send (Enter)"
            >
              {isStreaming ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Send size={13} />
              )}
            </button>
          </div>
        </div>
        <p className="text-xs text-center dark:text-gray-700 text-gray-500 mt-2">
          Review all proposals carefully before approving execution.
        </p>
      </div>
    </div>
  );
}

// -- Welcome screen --
function WelcomeScreen({
  onSelectPrompt,
}: {
  onSelectPrompt: (p: string) => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[55vh] gap-8 py-8">
      <motion.div
        className="text-center"
        initial={{ opacity: 0, y: 200 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="w-16 h-16 rounded-2xl bg-linear-to-br from-indigo-500 via-purple-500 to-zoho-red mx-auto mb-5 flex items-center justify-center shadow-2xl shadow-indigo-500/30">
          <span className="text-2xl">🤖</span>
        </div>
        <h2 className="text-xl font-bold dark:text-gray-100 text-gray-900 mb-2">
          Zoho CRM AI Agent
        </h2>
        <p className="text-sm text-gray-500 max-w-sm mx-auto leading-relaxed">
          Describe any Zoho CRM requirement in plain language. The AI will
          analyze, propose a complete implementation plan, and execute it via
          MCP.
        </p>
      </motion.div>
      <motion.div
        className="w-full max-w-lg space-y-2"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.15 }}
      >
        <p className="text-xs text-gray-600 flex items-center gap-1.5 mb-3">
          <Sparkles size={11} className="text-indigo-400" /> Try an example
        </p>
        {EXAMPLE_PROMPTS.map((p, i) => (
          <motion.button
            key={i}
            onClick={() => onSelectPrompt(p)}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            className="w-full text-left px-4 py-3 rounded-xl text-sm text-gray-500 dark:hover:text-gray-200 hover:text-gray-800 transition-all duration-200 group"
            style={{
              background: "var(--c-card)",
              border: "1px solid var(--c-border)",
            }}
          >
            <span className="group-hover:text-indigo-300 transition-colors line-clamp-2">
              {p}
            </span>
          </motion.button>
        ))}
      </motion.div>
    </div>
  );
}
