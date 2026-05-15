/**
 * MCP Client wrapper for connecting to a Zoho MCP server via HTTP transport.
 * Supports both Streamable HTTP (new) and SSE (legacy) transports.
 */

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { MCPConnectionStatus, MCPTool } from "@/types";

export interface MCPClientOptions {
  serverUrl: string;
  authToken?: string;
  timeoutMs?: number;
}

/**
 * Creates a new MCP client connected to the given server URL.
 * Caller is responsible for calling client.close() when done.
 */
export async function createMCPClient(
  options: MCPClientOptions,
): Promise<Client> {
  const { serverUrl, authToken, timeoutMs = 30_000 } = options;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (authToken) {
    headers["Authorization"] = `Bearer ${authToken}`;
  }

  const url = new URL(serverUrl);

  // Try Streamable HTTP transport first (MCP spec 2025-03-26+)
  const transport = new StreamableHTTPClientTransport(url, {
    requestInit: { headers },
    // @ts-expect-error - timeout may not be typed in all versions
    timeout: timeoutMs,
  });

  const client = new Client(
    { name: "zoho-crm-ai-agent", version: "1.0.0" },
    {},
  );

  await client.connect(transport);
  return client;
}

/**
 * Fetches the list of tools available on the MCP server.
 */
export async function fetchMCPTools(
  options: MCPClientOptions,
): Promise<MCPTool[]> {
  const client = await createMCPClient(options);
  try {
    const response = await client.listTools();
    return (response.tools ?? []) as MCPTool[];
  } finally {
    await client.close();
  }
}

/**
 * Tests the connection to the MCP server and returns status info.
 */
export async function testMCPConnection(
  options: MCPClientOptions,
): Promise<MCPConnectionStatus> {
  try {
    const client = await createMCPClient(options);
    try {
      const toolsResponse = await client.listTools();
      const tools = toolsResponse.tools ?? [];
      return {
        connected: true,
        toolCount: tools.length,
      };
    } finally {
      await client.close();
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { connected: false, error: message };
  }
}

/**
 * Calls a single MCP tool and returns its result.
 */
export async function callMCPTool(
  options: MCPClientOptions,
  toolName: string,
  toolArgs: Record<string, unknown>,
): Promise<{ result: unknown; isError: boolean }> {
  const client = await createMCPClient(options);
  try {
    const response = await client.callTool({
      name: toolName,
      arguments: toolArgs,
    });

    // Extract text content from the response
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const content = (response.content ?? []) as any[];
    const textParts = content
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .filter((c: any) => c.type === "text")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((c: any) => c.text as string)
      .join("\n");

    let parsed: unknown = textParts;
    try {
      parsed = JSON.parse(textParts);
    } catch {
      // keep as string if not JSON
    }

    return {
      result: parsed,
      isError: response.isError === true,
    };
  } finally {
    await client.close();
  }
}

/**
 * Converts MCP tool inputSchema to Gemini-compatible function declaration parameters.
 * Gemini requires uppercase type names (STRING, OBJECT, ARRAY, NUMBER, BOOLEAN, INTEGER).
 */
export function mcpSchemaToGeminiSchema(
  schema: MCPTool["inputSchema"],
): Record<string, unknown> {
  const typeMap: Record<string, string> = {
    string: "STRING",
    number: "NUMBER",
    integer: "INTEGER",
    boolean: "BOOLEAN",
    object: "OBJECT",
    array: "ARRAY",
  };

  function convertType(t: string | undefined): string {
    if (!t) return "STRING";
    return typeMap[t.toLowerCase()] ?? "STRING";
  }

  function convertProperty(
    prop: Record<string, unknown>,
  ): Record<string, unknown> {
    const converted: Record<string, unknown> = {
      type: convertType(prop.type as string | undefined),
    };
    if (prop.description) converted.description = prop.description;
    if (prop.enum) {
      // Gemini only allows enum on STRING type — coerce type, stringify values,
      // and drop any that produce an empty string (null/undefined/"" from MCP).
      const enumVals = (prop.enum as unknown[])
        .map((v) => String(v ?? ""))
        .filter((v) => v.length > 0);
      if (enumVals.length > 0) {
        converted.type = "STRING";
        converted.enum = enumVals;
      }
      // If all values were empty, omit the enum entirely so Gemini doesn't reject it.
    }
    if (prop.items) {
      converted.items = convertProperty(prop.items as Record<string, unknown>);
    }
    if (prop.properties) {
      const nested: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(
        prop.properties as Record<string, unknown>,
      )) {
        nested[k] = convertProperty(v as Record<string, unknown>);
      }
      converted.properties = nested;
    }
    return converted;
  }

  const properties: Record<string, unknown> = {};
  if (schema.properties) {
    for (const [key, value] of Object.entries(schema.properties)) {
      properties[key] = convertProperty(
        value as unknown as Record<string, unknown>,
      );
    }
  }

  return {
    type: "OBJECT",
    properties,
    required: schema.required ?? [],
  };
}
