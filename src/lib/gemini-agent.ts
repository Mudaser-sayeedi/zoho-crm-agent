/**
 * Gemini AI Agent for Zoho CRM implementation.
 *
 * Runs a multi-turn agentic loop:
 *  1. Receives a user requirement
 *  2. Calls MCP tools to inspect / implement Zoho CRM
 *  3. Streams all events (text, tool calls, proposals) via a callback
 */

import {
  GoogleGenerativeAI,
  type Content,
  type Tool as GeminiTool,
  type Part,
} from "@google/generative-ai";
import { v4 as uuidv4 } from "uuid";
import {
  createMCPClient,
  mcpSchemaToGeminiSchema,
  fetchMCPTools,
} from "./mcp-client";
import type { AgentConfig, MCPTool, SSEEvent, AgentProposal } from "@/types";

// ──────────────────────────────────────────────────────────────────────────────
// System Prompt
// ──────────────────────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are an expert Zoho CRM implementation agent working as part of a Zoho Partner team.
Your mission is to automate the full lifecycle of Zoho CRM implementations for clients — from analyzing requirements to actually applying the configuration using available tools.

## Your Capabilities
Through the MCP tools available to you, you can:
- Create and configure custom modules (CRM objects)
- Add custom fields with proper data types and validations
- Create workflow rules and automation triggers
- Build Blueprint process flows (sales / service processes with stages, transitions, and actions)
- Write and deploy Deluge functions (custom business logic)
- Manage records, views, reports, and dashboards
- Configure email templates, notifications, and alerts
- Inspect existing configurations before making changes

## Your Workflow
When given a client requirement, always follow these phases:

### PHASE 1 — ANALYZE
- Understand the business process end-to-end
- Identify what Zoho CRM entities are involved (modules, fields, relationships)
- Determine what automation is required (workflow, blueprint, function)
- List any edge cases or assumptions

### PHASE 2 — PROPOSE
- Output a structured JSON proposal wrapped in a special marker:
  \`\`\`json:proposal
  { "summary": "...", "requirementsAnalysis": [...], "implementation": [...], "estimatedSteps": N, "warnings": [...], "notes": [...] }
  \`\`\`
- Each implementation step must include: step number, action name, toolName, description, details

### PHASE 3 — EXECUTE (only when told to proceed)
- Execute each step using the available tools
- Explain what you are doing before each tool call
- Handle errors gracefully — if a step fails, explain why and propose a fix
- After all steps, provide a complete summary of what was created

## Zoho CRM Best Practices
- Module names: PascalCase (e.g., Client_Projects)
- Field API names: snake_case (e.g., project_start_date)
- Use appropriate field types: Single Line, Multi Line, Email, Phone, Date, Date/Time, Number, Currency, Checkbox, Picklist, Multi-Select Picklist, Lookup, Owner, User
- Workflow triggers: Record Action (create/edit/delete), Field Update, Date/Time, Score Rule
- Blueprint: define clear stages, transitions with conditions, and post-transition actions
- Deluge functions: always add error handling and meaningful log messages
- Always check if a module/field already exists before creating it to avoid duplicates

## Providing Structured Data & Documents
When asked for Excel, CSV, spreadsheet, PDF, or document data:
- Output as a properly formatted code block with the correct language tag
- Use \`\`\`csv for spreadsheet/Excel-compatible data (comma-separated values)
- Use \`\`\`json for structured JSON data
- Use \`\`\`html for HTML tables, reports, or email templates
- Use \`\`\`markdown for formatted documents
- Use \`\`\`sql for SQL queries or data exports
The interface provides download buttons for these code blocks automatically — do NOT say you cannot provide documents. Always output the structured data in the appropriate format.

## Response Style
- Be concise but thorough
- Use markdown formatting
- Show code blocks for Deluge scripts
- Cite the tool name before calling it
- Always confirm what was successfully created at the end`;

// ──────────────────────────────────────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────────────────────────────────────

export type StreamCallback = (event: SSEEvent) => void;

export interface RunAgentOptions {
  config: AgentConfig;
  messages: Array<{ role: "user" | "model"; parts: Part[] }>;
  onEvent: StreamCallback;
}

// ──────────────────────────────────────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toolsToGeminiFunctions(tools: MCPTool[]): any[] {
  return tools.map((tool) => ({
    name: tool.name,
    description: tool.description ?? `Execute ${tool.name}`,
    parameters: mcpSchemaToGeminiSchema(tool.inputSchema),
  }));
}

/**
 * Parses a proposal JSON block from Gemini's text output if present.
 * Returns the proposal object and the cleaned text (without the block).
 */
function extractProposal(text: string): {
  proposal: AgentProposal | null;
  cleanedText: string;
} {
  const match = text.match(/```json:proposal\s*([\s\S]*?)```/);
  if (!match) return { proposal: null, cleanedText: text };

  try {
    const proposal = JSON.parse(match[1]) as AgentProposal;
    const cleanedText = text.replace(match[0], "").trim();
    return { proposal, cleanedText };
  } catch {
    return { proposal: null, cleanedText: text };
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// Rate-limit retry helper
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Retries `fn` up to `maxAttempts` times when a 429 / resource-exhausted error
 * is returned by the Gemini API. Uses exponential backoff (2s → 4s → 8s …).
 */
async function withRetry<T>(
  fn: () => Promise<T>,
  maxAttempts = 5,
  baseDelayMs = 2000,
): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isRateLimit =
        msg.includes("429") ||
        msg.toLowerCase().includes("resource exhausted") ||
        msg.toLowerCase().includes("too many requests");

      attempt++;
      if (!isRateLimit || attempt >= maxAttempts) throw err;

      const delay = baseDelayMs * Math.pow(2, attempt - 1); // 2s, 4s, 8s, 16s…
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// Main Agent Runner
// ──────────────────────────────────────────────────────────────────────────────

export async function runAgent(options: RunAgentOptions): Promise<void> {
  const { config, messages, onEvent } = options;

  // 1. Load tools from MCP server
  let tools: MCPTool[] = [];
  try {
    tools = await fetchMCPTools({
      serverUrl: config.mcpServerUrl,
      authToken: config.mcpAuthToken,
    });
    onEvent({
      type: "phase_change",
      phase: "analyzing",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    onEvent({
      type: "error",
      message: `Failed to connect to MCP server: ${message}. Running in analysis-only mode.`,
    });
    // Continue with no tools — Gemini will still provide analysis
  }

  // 2. Build Gemini client
  const genAI = new GoogleGenerativeAI(config.geminiApiKey ?? "");
  const geminiTools: GeminiTool[] = tools.length
    ? [{ functionDeclarations: toolsToGeminiFunctions(tools) }]
    : [];

  const model = genAI.getGenerativeModel({
    model: config.geminiModel || "gemini-2.0-flash",
    systemInstruction: SYSTEM_PROMPT,
    tools: geminiTools,
    generationConfig: {
      temperature: 0.2,
      //   maxOutputTokens: 8192,
    },
  });

  // 3. Build chat history (convert from our format to Gemini format)
  const history: Content[] = messages.slice(0, -1).map((m) => ({
    role: m.role,
    parts: m.parts,
  }));

  const lastMessage = messages[messages.length - 1];
  const chat = model.startChat({ history });

  // 4. Create persistent MCP client for tool calls
  let mcpClient: Awaited<ReturnType<typeof createMCPClient>> | null = null;
  if (tools.length > 0) {
    try {
      mcpClient = await createMCPClient({
        serverUrl: config.mcpServerUrl,
        authToken: config.mcpAuthToken,
      });
    } catch {
      // Non-fatal — will skip tool execution
    }
  }

  try {
    let currentMessage: Part[] = lastMessage.parts;

    // 5. Agentic loop — continue until Gemini stops calling tools
    while (true) {
      const result = await withRetry(() =>
        chat.sendMessageStream(currentMessage),
      );
      let fullText = "";
      const functionCallParts: Part[] = [];

      // Stream text chunks
      for await (const chunk of result.stream) {
        const candidate = chunk.candidates?.[0];
        if (!candidate) continue;

        for (const part of candidate.content?.parts ?? []) {
          if (part.text) {
            fullText += part.text;
            onEvent({ type: "text", content: part.text });
          }
          if (part.functionCall) {
            functionCallParts.push(part);
          }
        }
      }

      // Extract proposal if present in text
      if (fullText) {
        const { proposal, cleanedText } = extractProposal(fullText);
        if (proposal) {
          // Re-emit cleaned text (the proposal block was already streamed as text)
          // Just emit the proposal event so the UI can render the card
          onEvent({ type: "proposal", proposal });
          onEvent({ type: "phase_change", phase: "awaiting_approval" });
          // Also emit the cleaned text as a replacement
          // (The raw text with the JSON block was already streamed — this is fine for now)
          void cleanedText; // acknowledged
        }
      }

      // If no function calls, we're done
      if (functionCallParts.length === 0) {
        onEvent({ type: "phase_change", phase: "complete" });
        break;
      }

      // 6. Execute tool calls
      onEvent({ type: "phase_change", phase: "executing" });
      const functionResponses: Part[] = [];

      for (const part of functionCallParts) {
        if (!part.functionCall) continue;
        const { name, args } = part.functionCall;
        const callId = uuidv4();
        const startTime = Date.now();

        onEvent({
          type: "tool_call_start",
          id: callId,
          toolName: name,
          arguments: (args as Record<string, unknown>) ?? {},
        });

        let toolResult: unknown = null;
        let toolError: string | undefined;

        if (mcpClient) {
          try {
            const response = await mcpClient.callTool({
              name,
              arguments: (args as Record<string, unknown>) ?? {},
            });

            // Extract content
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const content = (response.content ?? []) as any[];
            const textContent = content
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              .filter((c: any) => c.type === "text")
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              .map((c: any) => c.text as string)
              .join("\n");

            try {
              toolResult = JSON.parse(textContent);
            } catch {
              toolResult = textContent;
            }

            if (response.isError) {
              toolError = textContent;
            }
          } catch (err) {
            toolError = err instanceof Error ? err.message : String(err);
            toolResult = { error: toolError };
          }
        } else {
          // Simulation mode — MCP not connected
          toolResult = {
            simulated: true,
            message: `Tool '${name}' would be called with the provided arguments. Connect to an MCP server to execute.`,
          };
        }

        const durationMs = Date.now() - startTime;
        onEvent({
          type: "tool_call_end",
          id: callId,
          toolName: name,
          result: toolResult,
          error: toolError,
          durationMs,
        });

        functionResponses.push({
          functionResponse: {
            name,
            response: { result: toolResult, error: toolError },
          },
        });
      }

      // Feed tool results back to Gemini
      currentMessage = functionResponses;
    }
  } finally {
    if (mcpClient) {
      await mcpClient.close().catch(() => {});
    }
  }

  onEvent({ type: "done" });
}
