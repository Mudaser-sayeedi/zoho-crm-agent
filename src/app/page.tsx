"use client";

import { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import ConfigPanel from "@/components/ConfigPanel";
import ChatInterface from "@/components/ChatInterface";
import type { AgentConfig, MCPTool } from "@/types";

const DEFAULT_CONFIG: AgentConfig = {
  geminiModel: "gemini-2.0-flash",
  mcpServerUrl: "",
  mcpAuthToken: "",
};

const CONFIG_KEY = "zoho_agent_config";

export default function HomePage() {
  const [config, setConfig] = useState<AgentConfig>(DEFAULT_CONFIG);
  const [tools, setTools] = useState<MCPTool[]>([]);
  const [configLoaded, setConfigLoaded] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/config");
        // /api/config only returns geminiModel — MCP URL/token are backend-only secrets
        const serverDefaults: Partial<AgentConfig> = res.ok
          ? await res.json()
          : {};
        let merged: AgentConfig = { ...DEFAULT_CONFIG, ...serverDefaults };

        try {
          const saved = sessionStorage.getItem(CONFIG_KEY);
          if (saved) {
            const parsed = JSON.parse(saved) as Partial<AgentConfig>;
            merged = {
              geminiModel: parsed.geminiModel?.trim()
                ? parsed.geminiModel
                : merged.geminiModel,
              // MCP URL/token: user's session value if set, else empty (backend uses env)
              mcpServerUrl: parsed.mcpServerUrl?.trim() ?? "",
              mcpAuthToken: parsed.mcpAuthToken?.trim() ?? "",
            };
          }
        } catch {
          /* sessionStorage unavailable */
        }
        setConfig(merged);
      } catch {
        try {
          const saved = sessionStorage.getItem(CONFIG_KEY);
          if (saved) setConfig(JSON.parse(saved) as AgentConfig);
        } catch {
          /* ignore */
        }
      }
      setConfigLoaded(true);
    })();
  }, []);

  const handleConfigChange = (newConfig: AgentConfig) => {
    setConfig(newConfig);
    try {
      sessionStorage.setItem(CONFIG_KEY, JSON.stringify(newConfig));
    } catch {
      /* ignore */
    }
  };

  if (!configLoaded) {
    return (
      <div
        className="flex items-center justify-center h-screen"
        style={{ background: "var(--c-bg)" }}
      >
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center animate-pulse">
            <span className="text-lg">🤖</span>
          </div>
          <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <main
      className="flex h-screen overflow-hidden"
      style={{ background: "var(--c-bg)" }}
    >
      {/* ── Mobile sidebar overlay ── */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            className="fixed inset-0 z-50 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {/* backdrop */}
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setSidebarOpen(false)}
            />
            {/* panel */}
            <motion.div
              className="absolute left-0 top-0 h-full"
              initial={{ x: -320 }}
              animate={{ x: 0 }}
              exit={{ x: -320 }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
            >
              <ConfigPanel
                config={config}
                onChange={handleConfigChange}
                tools={tools}
                onToolsLoaded={setTools}
                onClose={() => setSidebarOpen(false)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Desktop sidebar ── */}
      <div className="hidden lg:flex flex-shrink-0">
        <ConfigPanel
          config={config}
          onChange={handleConfigChange}
          tools={tools}
          onToolsLoaded={setTools}
        />
      </div>

      {/* ── Chat ── */}
      <div className="flex-1 min-w-0 flex flex-col">
        <ChatInterface
          config={config}
          onOpenSidebar={() => setSidebarOpen(true)}
        />
      </div>
    </main>
  );
}
