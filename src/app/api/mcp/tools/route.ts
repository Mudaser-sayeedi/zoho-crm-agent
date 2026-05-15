/**
 * POST /api/mcp/tools
 * Returns the list of tools available on a given MCP server.
 */

import { NextRequest } from "next/server";
import { fetchMCPTools } from "@/lib/mcp-client";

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

  const { serverUrl, authToken } = body;

  if (!serverUrl || !isValidHttpUrl(serverUrl)) {
    return Response.json(
      { error: "A valid HTTP/HTTPS server URL is required" },
      { status: 400 },
    );
  }

  try {
    const tools = await fetchMCPTools({ serverUrl, authToken });
    return Response.json({ tools });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json({ error: message }, { status: 500 });
  }
}
