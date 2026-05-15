# Zoho CRM AI Agent 🤖

An AI-powered implementation agent for Zoho Partners. Describe any Zoho CRM requirement in plain language — the AI analyzes it, proposes a full implementation plan, and executes it automatically in your Zoho CRM account via the MCP (Model Context Protocol) server.

## How It Works

```
User Prompt
    │
    ▼
Gemini AI ──── Analyzes requirement
    │           Proposes implementation plan (modules, fields, workflows, blueprints, functions)
    │           User reviews & approves proposal
    │
    ▼
MCP Client ──── Connects to your Zoho MCP Server
    │           Executes tool calls step by step
    │           Streams real-time progress to the UI
    ▼
Zoho CRM ──── Changes applied to your Zoho CRM account
```

## Features

- **Natural language requirements** — describe what you need, AI understands
- **Two-phase workflow** — AI proposes first, executes only after approval
- **Live streaming** — see every tool call and result in real-time
- **MCP-powered** — works with any Zoho CRM MCP server via HTTP URL
- **Multi-model support** — gemini-2.0-flash, gemini-2.5-flash, gemini-2.5-pro
- **Session-safe** — credentials stored in sessionStorage, never sent to third parties

## What You Can Automate

| Category | Operations |
|---|---|
| **Modules** | Create custom modules, configure layouts |
| **Fields** | Add/update fields with proper types and validations |
| **Workflows** | Create workflow rules, triggers, and actions |
| **Blueprints** | Define stages, transitions, and process flows |
| **Functions** | Write and deploy Deluge scripts |
| **Records** | Create, update, search CRM records |
| **Views** | Create custom list views and filters |
| **Templates** | Email templates and notifications |

## Prerequisites

- **Node.js** 18+ 
- **Gemini API key** — [Get one at Google AI Studio](https://aistudio.google.com/apikey)
- **Zoho CRM MCP Server** running with HTTP transport (see options below)

## Quick Start

### 1. Clone & Install

```bash
git clone <this-repo>
cd zoho-crm-ai-agent
npm install
```

### 2. Configure Environment

```bash
cp .env.local.example .env.local
```

Edit `.env.local`:
```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.0-flash
```

> You can also configure the Gemini API key and MCP server URL directly in the UI sidebar.

### 3. Set Up a Zoho MCP Server

You need a running MCP server that connects to your Zoho CRM account.
Several options are available:

#### Option A: Community TypeScript MCP Server
```bash
git clone https://github.com/Mgabr90/zoho-mcp-server
cd zoho-mcp-server
npm install
cp .env.example .env
# Fill in your Zoho OAuth credentials
npm run build
npm start  # Starts on http://localhost:3001
```

#### Option B: Build your own MCP server
Use `@modelcontextprotocol/sdk` to create a server with Zoho CRM API tools.
See [MCP specification](https://spec.modelcontextprotocol.io) for details.

#### Option C: No MCP server
The agent will still analyze requirements and provide a full implementation plan in text form — useful for reviewing before manual implementation.

### 4. Run the App

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### 5. Configure in UI

In the left sidebar:
1. Enter your **Gemini API key**
2. Select your preferred **Gemini model**
3. Enter your **MCP Server URL** (e.g., `http://localhost:3001`)
4. Click **Test Connection**

## Example Prompts

```
When a client receives an assignment, create a workflow that automatically 
assigns it to an available team member, creates a task with a 2-day deadline, 
and sends an email notification.
```

```
Create a custom module called 'Client Projects' with fields for project name, 
start date, end date, budget, status (picklist), and a lookup to Accounts. 
Set up a blueprint with stages: Planning → In Progress → Review → Completed.
```

```
Build a Deluge function that runs daily and escalates any Deal in 
'Proposal Sent' stage for more than 7 days by changing its owner to 
the manager and logging a note.
```

## Architecture

```
src/
├── app/
│   ├── page.tsx                    # Main page (layout + state)
│   ├── layout.tsx                  # Root layout
│   ├── globals.css                 # Global styles
│   └── api/
│       ├── agent/route.ts          # Streaming AI agent endpoint (SSE)
│       └── mcp/
│           ├── connect/route.ts    # MCP connection test
│           └── tools/route.ts      # Fetch available tools
├── components/
│   ├── ChatInterface.tsx           # Main chat UI + SSE stream handler
│   ├── ConfigPanel.tsx             # Configuration sidebar
│   ├── MessageBubble.tsx           # Chat message with markdown
│   ├── ProposalCard.tsx            # Implementation proposal card
│   └── ToolCallLog.tsx             # Real-time tool call display
├── lib/
│   ├── mcp-client.ts               # MCP HTTP client wrapper
│   └── gemini-agent.ts             # Gemini AI agentic loop
└── types/
    └── index.ts                    # TypeScript type definitions
```

## Security Notes

- API keys are stored in **sessionStorage** only — cleared when browser session ends
- MCP server URLs are validated to prevent SSRF attacks
- All API routes validate input before making external requests
- No credentials are logged or persisted server-side

## Supported MCP Transports

The client uses **Streamable HTTP transport** (MCP spec 2025-03-26+).
Your MCP server must support this transport type.

Most modern MCP servers built with `@modelcontextprotocol/sdk` v1.x support it out of the box.

## License

MIT
