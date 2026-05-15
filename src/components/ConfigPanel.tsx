"use client";

import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plug,
  CheckCircle2,
  XCircle,
  Loader2,
  ChevronDown,
  ChevronUp,
  Wrench,
  Search,
  X,
  Cpu,
  Zap,
  Plus,
  Trash2,
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import ThemeToggle from "./ThemeToggle";
import type { AgentConfig, MCPTool } from "@/types";

interface MCPEndpoint {
  id: string;
  name: string;
  url: string;
  token?: string;
  isDefault?: boolean;
}

interface ConfigPanelProps {
  config: AgentConfig;
  onChange: (config: AgentConfig) => void;
  tools: MCPTool[];
  onToolsLoaded: (tools: MCPTool[]) => void;
  onClose?: () => void;
}

type ConnectionState = "idle" | "connecting" | "connected" | "error";

const INPUT_BASE =
  "w-full rounded-lg px-3 py-2 text-sm transition-colors duration-150 focus:outline-none " +
  "dark:bg-white/5 bg-black/5 dark:border dark:border-white/10 border border-black/10 " +
  "dark:text-gray-100 text-gray-900 dark:placeholder-gray-600 placeholder-gray-400 " +
  "dark:[color-scheme:dark] " +
  "focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/20";

const DEFAULT_ENDPOINT: MCPEndpoint = {
  id: "demo7",
  name: "demo7",
  url: "",
  isDefault: true,
};
const ENDPOINTS_KEY = "zoho_mcp_endpoints";
const SELECTED_EP_KEY = "zoho_mcp_selected_ep";

export default function ConfigPanel({
  config,
  onChange,
  tools,
  onToolsLoaded,
  onClose,
}: ConfigPanelProps) {
  const [connectionState, setConnectionState] =
    useState<ConnectionState>("idle");
  const [connectionError, setConnectionError] = useState("");
  const [showTools, setShowTools] = useState(false);
  const [toolSearch, setToolSearch] = useState("");

  // ── MCP Endpoint management ──────────────────────────────────────────────
  const [endpoints, setEndpoints] = useState<MCPEndpoint[]>([DEFAULT_ENDPOINT]);
  const [selectedId, setSelectedId] = useState("demo7");
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newToken, setNewToken] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(ENDPOINTS_KEY);
      const savedId = localStorage.getItem(SELECTED_EP_KEY) ?? "demo7";
      let loaded: MCPEndpoint[] = [DEFAULT_ENDPOINT];
      if (raw) {
        const parsed = JSON.parse(raw) as MCPEndpoint[];
        const hasDefault = parsed.some((e) => e.id === "demo7");
        loaded = hasDefault ? parsed : [DEFAULT_ENDPOINT, ...parsed];
      }
      setEndpoints(loaded);
      const matchById =
        loaded.find((e) => e.id === savedId) ?? DEFAULT_ENDPOINT;
      const matchByUrl = config.mcpServerUrl
        ? (loaded.find((e) => e.url === config.mcpServerUrl) ?? null)
        : null;
      const ep = matchByUrl ?? matchById;
      setSelectedId(ep.id);
      onChange({
        ...config,
        mcpServerUrl: ep.url,
        mcpAuthToken: ep.token ?? "",
      });
    } catch {
      /* localStorage unavailable */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectEndpoint = (id: string) => {
    const ep = endpoints.find((e) => e.id === id) ?? DEFAULT_ENDPOINT;
    setSelectedId(id);
    onChange({ ...config, mcpServerUrl: ep.url, mcpAuthToken: ep.token ?? "" });
    try {
      localStorage.setItem(SELECTED_EP_KEY, id);
    } catch {
      /* ignore */
    }
  };

  const addEndpoint = () => {
    const trimName = newName.trim();
    const trimUrl = newUrl.trim();
    if (!trimName || !trimUrl) return;
    const ep: MCPEndpoint = {
      id: uuidv4(),
      name: trimName,
      url: trimUrl,
      token: newToken.trim() || undefined,
    };
    const updated = [...endpoints, ep];
    setEndpoints(updated);
    try {
      localStorage.setItem(ENDPOINTS_KEY, JSON.stringify(updated));
    } catch {
      /* ignore */
    }
    setShowAddForm(false);
    setNewName("");
    setNewUrl("");
    setNewToken("");
    selectEndpoint(ep.id);
  };

  const deleteEndpoint = (id: string) => {
    const updated = endpoints.filter((e) => e.id !== id);
    setEndpoints(updated);
    try {
      localStorage.setItem(ENDPOINTS_KEY, JSON.stringify(updated));
    } catch {
      /* ignore */
    }
    selectEndpoint("demo7");
  };

  // ── ────────────────────────────────────────────────────────────────────────

  const filteredTools = useMemo(
    () =>
      tools.filter(
        (t) =>
          t.name.toLowerCase().includes(toolSearch.toLowerCase()) ||
          (t.description ?? "")
            .toLowerCase()
            .includes(toolSearch.toLowerCase()),
      ),
    [tools, toolSearch],
  );

  const handleConnect = async () => {
    setConnectionState("connecting");
    setConnectionError("");
    try {
      const res = await fetch("/api/mcp/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serverUrl: config.mcpServerUrl,
          authToken: config.mcpAuthToken,
        }),
      });
      const data = await res.json();
      if (data.connected) {
        setConnectionState("connected");
        onToolsLoaded(data.tools ?? []);
        setShowTools(true);
      } else {
        setConnectionState("error");
        setConnectionError(data.error ?? "Connection failed");
      }
    } catch (err) {
      setConnectionState("error");
      setConnectionError(err instanceof Error ? err.message : "Network error");
    }
  };

  return (
    <aside
      className="w-80 h-full flex flex-col"
      style={{
        background: "var(--c-sidebar)",
        borderRight: "1px solid var(--c-border)",
      }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3.5 flex-shrink-0"
        style={{ borderBottom: "1px solid var(--c-border)" }}
      >
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0">
            <Cpu size={13} className="text-white" />
          </div>
          <div>
            <h2 className="text-sm font-semibold dark:text-gray-100 text-gray-900">
              Configuration
            </h2>
            <p className="text-xs text-gray-500">Zoho CRM AI Agent</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          {onClose && (
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 dark:hover:text-white hover:text-gray-700 dark:hover:bg-white/10 hover:bg-black/10 transition-all lg:hidden"
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <SectionLabel icon={<Zap size={11} />} label="Gemini AI" />

        {/* Model */}
        <div>
          <label className="block text-xs font-medium text-gray-400 mb-1.5">
            Model
          </label>
          <select
            value={config.geminiModel}
            onChange={(e) =>
              onChange({ ...config, geminiModel: e.target.value })
            }
            className={INPUT_BASE + " appearance-none cursor-pointer"}
          >
            <option value="gemini-2.0-flash">gemini-2.0-flash (Fast)</option>
            <option value="gemini-2.5-flash-preview-05-20">
              gemini-2.5-flash (Latest)
            </option>
            <option value="gemini-2.5-pro">
              gemini-2.5-pro (Most capable)
            </option>
            <option value="gemini-1.5-pro">gemini-1.5-pro (Stable)</option>
          </select>
        </div>

        <div className="pt-1">
          <SectionLabel icon={<Plug size={11} />} label="MCP Server" />
        </div>

        {/* Endpoint selector */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-medium text-gray-400">
              Endpoint
            </label>
            <button
              type="button"
              onClick={() => setShowAddForm(!showAddForm)}
              className="flex items-center gap-0.5 text-xs text-indigo-400 hover:text-indigo-300 transition-colors"
            >
              <Plus size={11} /> Add
            </button>
          </div>
          <div className="flex gap-1.5">
            <select
              value={selectedId}
              onChange={(e) => selectEndpoint(e.target.value)}
              className={INPUT_BASE + " appearance-none cursor-pointer flex-1"}
            >
              {endpoints.map((ep) => (
                <option key={ep.id} value={ep.id}>
                  {ep.name}
                  {ep.isDefault ? " (default)" : ""}
                </option>
              ))}
            </select>
            {!endpoints.find((e) => e.id === selectedId)?.isDefault && (
              <button
                type="button"
                onClick={() => deleteEndpoint(selectedId)}
                title="Remove endpoint"
                className="w-9 flex-shrink-0 rounded-lg flex items-center justify-center text-red-400 hover:text-red-300 dark:bg-white/5 bg-black/5 dark:border dark:border-white/10 border border-black/10 transition-colors"
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
          <p className="text-xs text-gray-600 mt-1 truncate">
            {selectedId === "demo7"
              ? "Using server-configured endpoint"
              : (endpoints.find((e) => e.id === selectedId)?.url ?? "")}
          </p>
        </div>

        {/* Add endpoint form */}
        <AnimatePresence>
          {showAddForm && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.15 }}
              className="overflow-hidden"
            >
              <div
                className="rounded-xl p-3 space-y-2"
                style={{
                  background: "var(--c-card)",
                  border: "1px solid var(--c-border)",
                }}
              >
                <p className="text-xs font-medium text-gray-400">
                  New Endpoint
                </p>
                <input
                  type="text"
                  placeholder="Name (e.g. Production)"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className={INPUT_BASE}
                />
                <input
                  type="url"
                  placeholder="https://your-mcp-server.com/mcp/..."
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  className={INPUT_BASE}
                />
                <input
                  type="password"
                  placeholder="Auth token (optional)"
                  value={newToken}
                  onChange={(e) => setNewToken(e.target.value)}
                  className={INPUT_BASE}
                />
                <div className="flex gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={addEndpoint}
                    disabled={!newName.trim() || !newUrl.trim()}
                    className="flex-1 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Add Endpoint
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddForm(false);
                      setNewName("");
                      setNewUrl("");
                      setNewToken("");
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs dark:text-gray-400 text-gray-600 dark:hover:text-gray-200 hover:text-gray-800 dark:bg-white/5 bg-black/5 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Connect button */}
        <button
          onClick={handleConnect}
          disabled={connectionState === "connecting"}
          className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white shadow-lg shadow-indigo-500/20"
        >
          {connectionState === "connecting" ? (
            <>
              <Loader2 size={14} className="animate-spin" /> Connecting...
            </>
          ) : (
            <>
              <Plug size={14} /> Test Connection
            </>
          )}
        </button>

        {/* Status */}
        <AnimatePresence mode="wait">
          {connectionState === "connected" && (
            <motion.div
              key="ok"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-start gap-2 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg"
            >
              <CheckCircle2
                size={15}
                className="text-emerald-400 mt-0.5 flex-shrink-0"
              />
              <div className="text-xs text-emerald-400">
                <p className="font-semibold">Connected!</p>
                <p className="text-emerald-500/80 mt-0.5">
                  {tools.length} tools available
                </p>
              </div>
            </motion.div>
          )}
          {connectionState === "error" && (
            <motion.div
              key="err"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-lg"
            >
              <XCircle
                size={15}
                className="text-red-400 mt-0.5 flex-shrink-0"
              />
              <div className="text-xs text-red-400">
                <p className="font-semibold">Connection failed</p>
                <p className="text-red-400/70 mt-0.5 break-words">
                  {connectionError}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Tools panel */}
        {tools.length > 0 && (
          <div
            className="rounded-xl overflow-hidden"
            style={{ border: "1px solid var(--c-border)" }}
          >
            <button
              onClick={() => setShowTools(!showTools)}
              className="w-full flex items-center justify-between px-3 py-2.5 dark:hover:bg-white/5 hover:bg-black/5 transition-colors"
            >
              <span className="flex items-center gap-2 text-sm">
                <Wrench size={12} className="text-indigo-400" />
                <span className="font-medium dark:text-gray-200 text-gray-800">
                  {tools.length} MCP Tools
                </span>
              </span>
              {showTools ? (
                <ChevronUp size={13} className="text-gray-500" />
              ) : (
                <ChevronDown size={13} className="text-gray-500" />
              )}
            </button>

            <AnimatePresence>
              {showTools && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                  style={{ borderTop: "1px solid var(--c-border)" }}
                >
                  {/* Search bar */}
                  <div
                    className="p-2"
                    style={{ borderBottom: "1px solid var(--c-border)" }}
                  >
                    <div className="relative">
                      <Search
                        size={12}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500"
                      />
                      <input
                        type="text"
                        value={toolSearch}
                        onChange={(e) => setToolSearch(e.target.value)}
                        placeholder="Search tools..."
                        className="w-full pl-7 pr-7 py-1.5 text-xs rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500/30 dark:bg-black/20 bg-black/5 dark:border-white/10 border-black/10 border dark:text-gray-300 text-gray-700 dark:placeholder-gray-600 placeholder-gray-400"
                      />
                      {toolSearch && (
                        <button
                          onClick={() => setToolSearch("")}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-400"
                        >
                          <X size={10} />
                        </button>
                      )}
                    </div>
                    {toolSearch && (
                      <p className="text-xs mt-1.5 text-gray-600">
                        {filteredTools.length} of {tools.length} tools
                      </p>
                    )}
                  </div>

                  {/* List */}
                  <div className="max-h-60 overflow-y-auto">
                    {filteredTools.length === 0 ? (
                      <p className="text-xs text-center py-4 text-gray-600">
                        No tools match &ldquo;{toolSearch}&rdquo;
                      </p>
                    ) : (
                      filteredTools.map((tool) => (
                        <div
                          key={tool.name}
                          className="px-3 py-2 last:border-0 dark:hover:bg-white/5 hover:bg-black/5 transition-colors"
                          style={{ borderBottom: "1px solid var(--c-border)" }}
                        >
                          <p className="text-xs font-mono text-indigo-400 truncate">
                            {tool.name}
                          </p>
                          {tool.description && (
                            <p className="text-xs mt-0.5 line-clamp-2 text-gray-600">
                              {tool.description}
                            </p>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {connectionState === "idle" && (
          <div
            className="p-3 rounded-lg"
            style={{
              background: "rgba(245,158,11,0.08)",
              border: "1px solid rgba(245,158,11,0.15)",
            }}
          >
            <p className="text-xs text-gray-400">
              <span className="font-semibold text-amber-400">Tip:</span> Without
              MCP, the agent will analyze and propose solutions but won&apos;t
              execute changes in Zoho CRM.
            </p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div
        className="px-4 py-3 flex-shrink-0"
        style={{ borderTop: "1px solid var(--c-border)" }}
      >
        <p className="text-xs text-center dark:text-gray-700 text-gray-400">
          Zoho CRM AI Agent v1.0
        </p>
      </div>
    </aside>
  );
}

function SectionLabel({
  icon,
  label,
}: {
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gray-600">
      {icon}
      {label}
    </div>
  );
}
