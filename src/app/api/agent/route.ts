/**
 * POST /api/agent
 *
 * Streaming AI agent endpoint.
 * Accepts a user message + config, streams SSE events back to the client.
 */

import { NextRequest } from "next/server";
import { runAgent } from "@/lib/gemini-agent";
import type { AgentRequestBody, SSEEvent } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Validate URL to prevent SSRF
function isValidHttpUrl(urlStr: string): boolean {
  try {
    const url = new URL(urlStr);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  let body: AgentRequestBody;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { messages, config } = body;

  // Resolve API key from env (never trust the client)
  const geminiApiKey = process.env.GEMINI_API_KEY ?? "";
  if (!geminiApiKey) {
    return new Response(
      JSON.stringify({
        error: "Gemini API key is not configured on the server",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  // Resolve MCP URL: user-supplied takes priority, fall back to env
  const mcpServerUrl =
    config?.mcpServerUrl?.trim() || process.env.MCP_SERVER_URL || "";
  const mcpAuthToken =
    config?.mcpAuthToken?.trim() || process.env.MCP_AUTH_TOKEN || undefined;

  if (mcpServerUrl && !isValidHttpUrl(mcpServerUrl)) {
    return new Response(JSON.stringify({ error: "Invalid MCP server URL" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!messages?.length) {
    return new Response(
      JSON.stringify({ error: "At least one message is required" }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  // Build the effective config with server-side secrets injected
  const effectiveConfig = {
    ...config,
    geminiApiKey,
    mcpServerUrl,
    mcpAuthToken,
  };

  // Convert messages to Gemini content format
  const geminiMessages = messages.map((m) => ({
    role: m.role === "user" ? "user" : ("model" as "user" | "model"),
    parts: [{ text: m.content }],
  }));

  // Create SSE stream
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: SSEEvent) => {
        const data = `data: ${JSON.stringify(event)}\n\n`;
        controller.enqueue(encoder.encode(data));
      };

      try {
        await runAgent({
          config: effectiveConfig,
          messages: geminiMessages,
          onEvent: send,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        send({ type: "error", message });
        send({ type: "done" });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
