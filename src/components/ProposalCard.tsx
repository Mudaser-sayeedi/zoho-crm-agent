"use client";

import {
  CheckCircle2,
  AlertTriangle,
  Info,
  Zap,
  ArrowRight,
} from "lucide-react";
import type { AgentProposal } from "@/types";

interface ProposalCardProps {
  proposal: AgentProposal;
  onApprove: () => void;
  onReject: () => void;
  isExecuting?: boolean;
}

const stepIcons: Record<string, string> = {
  create_module: "📦",
  create_field: "🏷️",
  create_workflow: "⚡",
  create_blueprint: "🗺️",
  create_function: "🔧",
  create_record: "📝",
  create_view: "👁️",
  create_template: "📄",
  update: "✏️",
  delete: "🗑️",
  configure: "⚙️",
  other: "🔹",
};

/** Safely converts any value to a renderable string. */
function str(v: unknown): string {
  if (typeof v === "string") return v;
  if (v === null || v === undefined) return "";
  return JSON.stringify(v);
}

function getStepIcon(toolName: string): string {
  for (const [key, icon] of Object.entries(stepIcons)) {
    if (toolName.toLowerCase().includes(key.replace("_", ""))) return icon;
  }
  return "🔹";
}

export default function ProposalCard({
  proposal,
  onApprove,
  onReject,
  isExecuting = false,
}: ProposalCardProps) {
  return (
    <div className="rounded-xl border border-zoho-accent/40 bg-zoho-darker/80 overflow-hidden animate-slide-up">
      {/* Header */}
      <div className="bg-gradient-to-r from-zoho-accent/20 to-zoho-red/10 px-4 py-3 border-b border-zoho-accent/30">
        <div className="flex items-center gap-2">
          <Zap size={16} className="text-zoho-accent" />
          <h3 className="text-sm font-semibold text-white">
            Implementation Proposal
          </h3>
          <span className="ml-auto text-xs bg-zoho-accent/30 text-purple-300 px-2 py-0.5 rounded-full">
            {proposal.estimatedSteps} step
            {proposal.estimatedSteps !== 1 ? "s" : ""}
          </span>
        </div>
        <p className="mt-1.5 text-sm text-gray-300">{str(proposal.summary)}</p>
      </div>

      <div className="p-4 space-y-4">
        {/* Requirements Analysis */}
        {proposal.requirementsAnalysis?.length > 0 && (
          <div>
            <p className="text-xs font-medium text-gray-400 mb-2 flex items-center gap-1.5">
              <Info size={12} /> Requirements Analysis
            </p>
            <ul className="space-y-1">
              {proposal.requirementsAnalysis.map((req, i) => (
                <li key={i} className="text-xs text-gray-400 flex gap-2">
                  <span className="text-zoho-accent mt-0.5">•</span>
                  <span>
                    {typeof req === "string" ? req : JSON.stringify(req)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Implementation Steps */}
        <div>
          <p className="text-xs font-medium text-gray-400 mb-2 flex items-center gap-1.5">
            <CheckCircle2 size={12} /> Implementation Steps
          </p>
          <div className="space-y-2">
            {proposal.implementation?.map((step, i) => (
              <div
                key={i}
                className="flex gap-3 p-2.5 rounded-lg bg-zoho-card/50 border border-zoho-border/50"
              >
                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-zoho-accent/20 border border-zoho-accent/40 flex items-center justify-center">
                  <span className="text-xs font-bold text-zoho-accent">
                    {step.step}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm">
                      {getStepIcon(str(step.toolName))}
                    </span>
                    <span className="text-xs font-medium text-white truncate">
                      {str(step.action)}
                    </span>
                    <span className="text-xs font-mono text-blue-400 bg-blue-900/20 px-1.5 py-0.5 rounded border border-blue-800/30 truncate flex-shrink-0">
                      {str(step.toolName)}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mt-1">
                    {str(step.description)}
                  </p>
                  {step.details && (
                    <p className="text-xs text-gray-600 mt-0.5">
                      {str(step.details)}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Warnings */}
        {(proposal.warnings?.length ?? 0) > 0 && (
          <div className="p-3 bg-yellow-900/10 border border-yellow-800/30 rounded-lg">
            <p className="text-xs font-medium text-yellow-500 flex items-center gap-1.5 mb-2">
              <AlertTriangle size={12} /> Warnings
            </p>
            <ul className="space-y-1">
              {proposal.warnings!.map((w, i) => (
                <li key={i} className="text-xs text-yellow-600 flex gap-2">
                  <span>•</span>{" "}
                  <span>{typeof w === "string" ? w : JSON.stringify(w)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Notes */}
        {(proposal.notes?.length ?? 0) > 0 && (
          <div className="p-3 bg-blue-900/10 border border-blue-800/30 rounded-lg">
            <p className="text-xs font-medium text-blue-400 flex items-center gap-1.5 mb-2">
              <Info size={12} /> Notes
            </p>
            <ul className="space-y-1">
              {proposal.notes!.map((n, i) => (
                <li key={i} className="text-xs text-blue-400/70 flex gap-2">
                  <span>•</span>{" "}
                  <span>{typeof n === "string" ? n : JSON.stringify(n)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Action Buttons */}
        {!isExecuting && (
          <div className="flex gap-3 pt-1">
            <button
              onClick={onApprove}
              className="flex-1 py-2 px-4 bg-zoho-green/10 hover:bg-zoho-green/20 border border-zoho-green/40 hover:border-zoho-green/60 text-zoho-green rounded-lg text-sm font-medium transition-all duration-200 flex items-center justify-center gap-2"
            >
              <CheckCircle2 size={15} />
              Approve &amp; Execute
              <ArrowRight size={13} />
            </button>
            <button
              onClick={onReject}
              className="py-2 px-4 bg-red-900/10 hover:bg-red-900/20 border border-red-800/40 hover:border-red-700/60 text-red-400 rounded-lg text-sm font-medium transition-all duration-200"
            >
              Reject
            </button>
          </div>
        )}

        {isExecuting && (
          <div className="flex items-center justify-center gap-2 py-2 text-sm text-zoho-accent">
            <span className="flex gap-1">
              <span className="w-2 h-2 rounded-full bg-zoho-accent animate-bounce [animation-delay:0ms]" />
              <span className="w-2 h-2 rounded-full bg-zoho-accent animate-bounce [animation-delay:150ms]" />
              <span className="w-2 h-2 rounded-full bg-zoho-accent animate-bounce [animation-delay:300ms]" />
            </span>
            Executing implementation...
          </div>
        )}
      </div>
    </div>
  );
}
