"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
import {
  Bot,
  User,
  AlertCircle,
  CheckCircle2,
  Copy,
  Check,
  Download,
  RefreshCw,
} from "lucide-react";
import type { ChatMessage } from "@/types";
import ToolCallLog from "./ToolCallLog";
import ProposalCard from "./ProposalCard";

interface MessageBubbleProps {
  message: ChatMessage;
  onApproveProposal?: (messageId: string) => void;
  onRejectProposal?: (messageId: string) => void;
  isExecutingProposal?: boolean;
  onRegenerate?: (messageId: string) => void;
}

const DOWNLOADABLE_LANGS = new Set([
  "csv",
  "json",
  "html",
  "xml",
  "md",
  "markdown",
  "sql",
  "txt",
  "yaml",
  "yml",
]);
const LANG_EXTENSION: Record<string, string> = {
  csv: "csv",
  json: "json",
  html: "html",
  xml: "xml",
  md: "md",
  markdown: "md",
  sql: "sql",
  txt: "txt",
  yaml: "yaml",
  yml: "yml",
};
const LANG_MIME: Record<string, string> = {
  csv: "text/csv",
  json: "application/json",
  html: "text/html",
  xml: "application/xml",
  sql: "text/plain",
  txt: "text/plain",
  md: "text/markdown",
  markdown: "text/markdown",
  yaml: "text/yaml",
  yml: "text/yaml",
};

function downloadText(content: string, lang: string) {
  const ext = LANG_EXTENSION[lang] ?? "txt";
  const mime = LANG_MIME[lang] ?? "text/plain";
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `export.${ext}`;
  a.click();
  URL.revokeObjectURL(url);
}

function CopyButton({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };
  return (
    <button
      onClick={handleCopy}
      title={copied ? "Copied!" : "Copy"}
      className={`w-7 h-7 rounded-md flex items-center justify-center transition-all duration-150 ${
        copied
          ? "bg-emerald-500/20 text-emerald-400"
          : "dark:bg-white/5 bg-black/5 dark:hover:bg-white/15 hover:bg-black/10 text-gray-500 dark:hover:text-gray-300 hover:text-gray-700"
      } ${className}`}
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
    </button>
  );
}

export default function MessageBubble({
  message,
  onApproveProposal,
  onRejectProposal,
  isExecutingProposal,
  onRegenerate,
}: MessageBubbleProps) {
  const isUser = message.role === "user";
  const content =
    typeof message.content === "string"
      ? message.content
      : JSON.stringify(message.content);

  return (
    <div
      className={`group flex gap-3 py-2 ${isUser ? "flex-row-reverse" : "flex-row"}`}
    >
      {/* ── Avatar ── */}
      <div
        className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
          isUser
            ? "bg-indigo-600/20 border border-indigo-500/30"
            : "bg-zoho-accent/20 border border-zoho-accent/40"
        }`}
      >
        {isUser ? (
          <User size={15} className="text-indigo-400" />
        ) : (
          <Bot size={15} className="text-zoho-accent" />
        )}
      </div>

      {/* ── Content ── */}
      <div
        className={`flex-1 min-w-0 max-w-[80%] flex flex-col gap-2 ${isUser ? "items-end" : "items-start"}`}
      >
        {/* Phase badge */}
        {message.phase && !isUser && <PhaseBadge phase={message.phase} />}

        {/* Bubble */}
        {content && (
          <div
            className={`flex items-start gap-1 max-w-full ${isUser ? "flex-row" : "flex-row-reverse"}`}
          >
            {/* Copy button — top-left for user, top-right for assistant */}
            {!message.isStreaming && (
              <div className="shrink-0 mt-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                <CopyButton text={content} />
              </div>
            )}
            <div
              className={`relative rounded-2xl px-4 py-3 text-sm leading-relaxed overflow-hidden min-w-0 ${
                isUser
                  ? "bg-indigo-600/15 border border-indigo-500/20 dark:text-gray-100 text-gray-900 rounded-tr-sm"
                  : "border dark:text-gray-200 text-gray-800 rounded-tl-sm"
              }`}
              style={
                !isUser
                  ? {
                      background: "var(--c-card)",
                      borderColor: "var(--c-border)",
                    }
                  : undefined
              }
            >
              {isUser ? (
                <p className="whitespace-pre-wrap wrap-break-word">{content}</p>
              ) : (
                <div className="prose dark:prose-invert prose-sm max-w-none wrap-break-word">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={markdownComponents}
                  >
                    {content}
                  </ReactMarkdown>
                </div>
              )}

              {/* Streaming cursor */}
              {message.isStreaming && (
                <span className="inline-block w-1.5 h-4 bg-indigo-400 ml-0.5 animate-pulse rounded-sm" />
              )}
            </div>
          </div>
        )}

        {/* Proposal Card */}
        {message.proposal && onApproveProposal && onRejectProposal && (
          <div className="w-full">
            <ProposalCard
              proposal={message.proposal}
              onApprove={() => onApproveProposal(message.id)}
              onReject={() => onRejectProposal(message.id)}
              isExecuting={isExecutingProposal}
            />
          </div>
        )}

        {/* Tool Call Log */}
        {message.toolCalls && message.toolCalls.length > 0 && (
          <div className="w-full">
            <ToolCallLog toolCalls={message.toolCalls} />
          </div>
        )}

        {/* Timestamp + per-message regenerate */}
        <div className="flex items-center gap-2 px-1">
          <p className="text-xs text-gray-700">
            {new Date(message.timestamp).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
          {!isUser && !message.isStreaming && onRegenerate && (
            <button
              onClick={() => onRegenerate(message.id)}
              title="Regenerate this response"
              className="opacity-0 group-hover:opacity-100 transition-all duration-150 flex items-center gap-1 text-xs text-gray-600 hover:text-indigo-400"
            >
              <RefreshCw size={10} />
              <span>Regenerate</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Markdown renderer components ─────────────────────────────────────────────
type CodeProps = {
  className?: string;
  children?: React.ReactNode;
  node?: unknown;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [k: string]: any;
};

const markdownComponents = {
  code({ className, children, ...props }: CodeProps) {
    const match = /language-(\w+)/.exec(className ?? "");
    const isInline = !className;
    if (!isInline && match) {
      const lang = match[1].toLowerCase();
      const codeText = String(children).replace(/\n$/, "");
      const canDownload = DOWNLOADABLE_LANGS.has(lang);
      return (
        <div
          className="relative group/code my-3 rounded-xl overflow-hidden"
          style={{ border: "1px solid var(--c-border)" }}
        >
          {/* Code block header */}
          <div
            className="flex items-center justify-between px-3 py-1.5 bg-black/40"
            style={{ borderBottom: "1px solid var(--c-border)" }}
          >
            <span className="text-xs font-mono text-gray-500">{lang}</span>
            <div className="flex items-center gap-1">
              {canDownload && (
                <button
                  onClick={() => downloadText(codeText, lang)}
                  title={`Download .${LANG_EXTENSION[lang] ?? "txt"}`}
                  className="w-7 h-7 rounded-md flex items-center justify-center bg-white/5 hover:bg-indigo-500/20 text-gray-500 hover:text-indigo-300 transition-all"
                >
                  <Download size={12} />
                </button>
              )}
              <CopyButton text={codeText} />
            </div>
          </div>
          <SyntaxHighlighter
            style={vscDarkPlus as Record<string, React.CSSProperties>}
            language={lang}
            PreTag="div"
            className="m-0! rounded-none! text-xs"
          >
            {codeText}
          </SyntaxHighlighter>
        </div>
      );
    }
    return (
      <code
        className="bg-black/40 text-blue-300 px-1.5 py-0.5 rounded text-xs font-mono"
        {...props}
      >
        {children}
      </code>
    );
  },
  pre({ children }: { children?: React.ReactNode }) {
    return <>{children}</>;
  },
  h1: ({ children }: { children?: React.ReactNode }) => (
    <h1 className="text-base font-bold text-white mt-3 mb-2">{children}</h1>
  ),
  h2: ({ children }: { children?: React.ReactNode }) => (
    <h2 className="text-sm font-semibold text-white mt-3 mb-1.5">{children}</h2>
  ),
  h3: ({ children }: { children?: React.ReactNode }) => (
    <h3 className="text-sm font-medium text-gray-200 mt-2 mb-1">{children}</h3>
  ),
  ul: ({ children }: { children?: React.ReactNode }) => (
    <ul className="list-disc list-inside space-y-1 my-2">{children}</ul>
  ),
  ol: ({ children }: { children?: React.ReactNode }) => (
    <ol className="list-decimal list-inside space-y-1 my-2">{children}</ol>
  ),
  li: ({ children }: { children?: React.ReactNode }) => (
    <li className="text-gray-300">{children}</li>
  ),
  p: ({ children }: { children?: React.ReactNode }) => (
    <p className="my-1.5">{children}</p>
  ),
  strong: ({ children }: { children?: React.ReactNode }) => (
    <strong className="text-white font-semibold">{children}</strong>
  ),
  blockquote: ({ children }: { children?: React.ReactNode }) => (
    <blockquote className="border-l-2 border-zoho-accent pl-3 my-2 text-gray-400 italic">
      {children}
    </blockquote>
  ),
  table: ({ children }: { children?: React.ReactNode }) => (
    <div className="overflow-x-auto my-3">
      <table
        className="min-w-full text-xs"
        style={{ border: "1px solid var(--c-border)", borderRadius: "0.5rem" }}
      >
        {children}
      </table>
    </div>
  ),
  th: ({ children }: { children?: React.ReactNode }) => (
    <th
      className="px-3 py-2 text-left font-medium text-gray-300"
      style={{
        background: "var(--c-card)",
        borderBottom: "1px solid var(--c-border)",
      }}
    >
      {children}
    </th>
  ),
  td: ({ children }: { children?: React.ReactNode }) => (
    <td
      className="px-3 py-2 text-gray-400"
      style={{ borderBottom: "1px solid var(--c-border)" }}
    >
      {children}
    </td>
  ),
};

// ── Phase badge ───────────────────────────────────────────────────────────────
function PhaseBadge({ phase }: { phase: string }) {
  const config: Record<
    string,
    { label: string; color: string; icon?: React.ReactNode }
  > = {
    analyzing: {
      label: "Analyzing",
      color: "text-blue-400 bg-blue-900/20 border-blue-800/40",
      icon: (
        <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
      ),
    },
    proposing: {
      label: "Proposing solution",
      color: "text-purple-400 bg-purple-900/20 border-purple-800/40",
      icon: (
        <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse" />
      ),
    },
    awaiting_approval: {
      label: "Awaiting approval",
      color: "text-amber-400 bg-amber-900/20 border-amber-800/40",
    },
    executing: {
      label: "Executing",
      color: "text-indigo-400 bg-indigo-900/20 border-indigo-800/40",
      icon: (
        <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
      ),
    },
    complete: {
      label: "Complete",
      color: "text-emerald-400 bg-emerald-900/20 border-emerald-800/40",
      icon: <CheckCircle2 size={10} />,
    },
    error: {
      label: "Error",
      color: "text-red-400 bg-red-900/20 border-red-800/40",
      icon: <AlertCircle size={10} />,
    },
  };
  const c = config[phase];
  if (!c) return null;
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full border ${c.color}`}
    >
      {c.icon}
      {c.label}
    </span>
  );
}
