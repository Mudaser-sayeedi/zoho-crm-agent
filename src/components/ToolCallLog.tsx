"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  Terminal,
} from "lucide-react";
import type { ToolCallInfo } from "@/types";

interface ToolCallLogProps {
  toolCalls: ToolCallInfo[];
}

export default function ToolCallLog({ toolCalls }: ToolCallLogProps) {
  if (toolCalls.length === 0) return null;

  return (
    <div className="mt-3 space-y-2">
      {toolCalls.map((call) => (
        <ToolCallItem key={call.id} call={call} />
      ))}
    </div>
  );
}

function ToolCallItem({ call }: { call: ToolCallInfo }) {
  const [expanded, setExpanded] = useState(false);

  const statusIcon = {
    pending: <Clock size={13} className="text-gray-500" />,
    running: <Loader2 size={13} className="text-blue-400 animate-spin" />,
    success: <CheckCircle2 size={13} className="text-zoho-green" />,
    error: <XCircle size={13} className="text-red-400" />,
  }[call.status];

  const borderColor = {
    pending: "border-gray-700",
    running: "border-blue-700",
    success: "border-green-800",
    error: "border-red-800",
  }[call.status];

  const bgColor = {
    pending: "bg-gray-900/30",
    running: "bg-blue-900/20",
    success: "bg-green-900/10",
    error: "bg-red-900/10",
  }[call.status];

  return (
    <div
      className={`rounded-lg border ${borderColor} ${bgColor} overflow-hidden text-xs font-mono`}
    >
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-2 px-3 py-2 hover:bg-white/5 transition-colors text-left"
      >
        {statusIcon}
        <Terminal size={11} className="text-gray-500" />
        <span className="text-blue-300 flex-1 truncate">{call.toolName}</span>
        {call.status === "success" && call.completedAt && call.startedAt && (
          <span className="text-gray-600 text-xs mr-1">
            {call.completedAt - call.startedAt}ms
          </span>
        )}
        {expanded ? (
          <ChevronUp size={12} className="text-gray-500 shrink-0" />
        ) : (
          <ChevronDown size={12} className="text-gray-500 shrink-0" />
        )}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div className="border-t border-inherit px-3 pb-3 pt-2 space-y-2">
              {/* Arguments */}
              <div>
                <p className="text-gray-500 mb-1">Arguments:</p>
                <pre className="text-gray-300 text-xs overflow-x-auto whitespace-pre-wrap wrap-break-word bg-black/30 rounded p-2">
                  {JSON.stringify(call.arguments, null, 2)}
                </pre>
              </div>

              {/* Result */}
              {call.result !== undefined && (
                <div>
                  <p className="text-gray-500 mb-1">Result:</p>
                  <pre className="text-green-300 text-xs overflow-x-auto whitespace-pre-wrap wrap-break-word bg-black/30 rounded p-2">
                    {JSON.stringify(call.result, null, 2)}
                  </pre>
                </div>
              )}

              {/* Error */}
              {call.error !== undefined && call.error !== null && (
                <div>
                  <p className="text-gray-500 mb-1">Error:</p>
                  <pre className="text-red-300 text-xs overflow-x-auto whitespace-pre-wrap wrap-break-word bg-black/30 rounded p-2">
                    {typeof call.error === "string"
                      ? call.error
                      : JSON.stringify(call.error, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
