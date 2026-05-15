// ============================================================
// Agent Configuration
// ============================================================

export interface AgentConfig {
  geminiApiKey?: string; // never sent from frontend; injected by backend from env
  geminiModel: string;
  mcpServerUrl: string;
  mcpAuthToken?: string;
}

// ============================================================
// MCP Types
// ============================================================

export interface MCPTool {
  name: string;
  description?: string;
  inputSchema: {
    type: string;
    properties?: Record<string, MCPToolProperty>;
    required?: string[];
  };
}

export interface MCPToolProperty {
  type: string;
  description?: string;
  enum?: string[];
  items?: MCPToolProperty;
  properties?: Record<string, MCPToolProperty>;
}

export interface MCPConnectionStatus {
  connected: boolean;
  serverName?: string;
  serverVersion?: string;
  toolCount?: number;
  error?: string;
}

// ============================================================
// Chat / Message Types
// ============================================================

export type MessageRole = "user" | "assistant";
export type MessagePhase =
  | "analyzing"
  | "proposing"
  | "awaiting_approval"
  | "executing"
  | "complete"
  | "error";

export interface ToolCallInfo {
  id: string;
  toolName: string;
  arguments: Record<string, unknown>;
  result?: unknown;
  error?: string;
  status: "pending" | "running" | "success" | "error";
  startedAt?: number;
  completedAt?: number;
}

export interface ProposalStep {
  step: number;
  action: string;
  toolName: string;
  description: string;
  details?: string;
}

export interface AgentProposal {
  summary: string;
  requirementsAnalysis: string[];
  implementation: ProposalStep[];
  estimatedSteps: number;
  warnings?: string[];
  notes?: string[];
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: string;
  phase?: MessagePhase;
  toolCalls?: ToolCallInfo[];
  proposal?: AgentProposal;
  isStreaming?: boolean;
}

// ============================================================
// API Request / Response Types
// ============================================================

export interface AgentRequestBody {
  messages: ChatMessageInput[];
  config: AgentConfig;
  phase?: "analyze" | "execute";
}

export interface ChatMessageInput {
  role: MessageRole;
  content: string;
}

// ============================================================
// SSE Event Types
// ============================================================

export type SSEEventType =
  | "text"
  | "tool_call_start"
  | "tool_call_end"
  | "proposal"
  | "phase_change"
  | "error"
  | "done";

export interface SSETextEvent {
  type: "text";
  content: string;
}

export interface SSEToolCallStartEvent {
  type: "tool_call_start";
  id: string;
  toolName: string;
  arguments: Record<string, unknown>;
}

export interface SSEToolCallEndEvent {
  type: "tool_call_end";
  id: string;
  toolName: string;
  result?: unknown;
  error?: string;
  durationMs: number;
}

export interface SSEProposalEvent {
  type: "proposal";
  proposal: AgentProposal;
}

export interface SSEPhaseEvent {
  type: "phase_change";
  phase: MessagePhase;
}

export interface SSEErrorEvent {
  type: "error";
  message: string;
}

export interface SSEDoneEvent {
  type: "done";
}

export type SSEEvent =
  | SSETextEvent
  | SSEToolCallStartEvent
  | SSEToolCallEndEvent
  | SSEProposalEvent
  | SSEPhaseEvent
  | SSEErrorEvent
  | SSEDoneEvent;
