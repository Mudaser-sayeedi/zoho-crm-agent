/**
 * POST /api/mcp/connect
 * Tests connectivity to a Zoho MCP server and returns status + available tools.
 */

import { NextRequest } from "next/server";
import { testMCPConnection, fetchMCPTools } from "@/lib/mcp-client";

function isValidHttpUrl(urlStr: string): boolean {
  try {
    const url = new URL(urlStr);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  let body: { serverUrl: string; authToken?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { serverUrl: bodyUrl, authToken: bodyToken } = body;

  // User-supplied URL takes priority; fall back to server env
  const serverUrl = bodyUrl?.trim() || process.env.MCP_SERVER_URL || "";
  const authToken =
    bodyToken?.trim() || process.env.MCP_AUTH_TOKEN || undefined;

  if (!serverUrl || !isValidHttpUrl(serverUrl)) {
    return Response.json(
      {
        error:
          "A valid HTTP/HTTPS server URL is required (or set MCP_SERVER_URL in server env)",
      },
      { status: 400 },
    );
  }

  const status = await testMCPConnection({ serverUrl, authToken });

  if (!status.connected) {
    return Response.json(
      { connected: false, error: status.error },
      { status: 200 },
    );
  }

  // Also fetch tools for the UI
  let tools: unknown[] = [];
  try {
    tools = await fetchMCPTools({ serverUrl, authToken });
  } catch {
    // Non-fatal
  }

  return Response.json({
    connected: true,
    toolCount: status.toolCount,
    tools,
  });
}
