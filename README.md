# promptgen — AI Prompt Infrastructure

Reusable prompt optimization platform for **Cursor (MCP)**, **REST APIs**, **CLI**, and future agents.

One shared service (`promptService`) powers every transport.

## Architecture

```
                    ┌─────────────────────────┐
                    │  services/promptService │
                    │  optimizePrompt()       │
                    └───────────┬─────────────┘
                                │
           ┌────────────────────┼────────────────────┐
           ▼                    ▼                    ▼
    MCP optimize_prompt   POST /optimize      (future CLI)
    (Cursor, stdio)       (HTTP clients)
```

## Project structure

```
src/
├── server.js                 # Entry: MCP stdio + Express REST
├── services/
│   └── promptService.js      # Shared OpenAI optimization logic
├── tools/
│   └── optimizePrompt.js     # MCP tool handler
├── routes/
│   └── optimize.js           # REST POST /optimize
└── utils/
    ├── logger.js             # stderr logging (MCP-safe)
    ├── validation.js         # Zod schemas + parseOptimizeInput
    └── errors.js             # AppError / ValidationError
```

## Quick start

```bash
npm install
cp .env.example .env
# Edit .env — set OPENAI_API_KEY

# REST API (recommended for curl / Postman)
npm run api

# MCP + REST (used by Cursor via mcp.json)
npm run mcp
```

> **Important:** Use `npm run api` for REST testing. If you see `Cannot POST /optimize`,
> an old process may still be on port 3000 — run `lsof -ti:3000 | xargs kill -9` then restart.

## Environment variables

| Variable         | Required | Default       | Description                |
|------------------|----------|---------------|----------------------------|
| `OPENAI_API_KEY` | yes      | —             | OpenAI API key             |
| `OPENAI_MODEL`   | no       | `gpt-4o-mini` | Model for optimization     |
| `PORT`           | no       | `3000`        | REST / health port         |

## Prompt modes

| Mode         | Use case |
|--------------|----------|
| `simple`     | Concise implementation prompts (~150–400 words) |
| `standard`   | Balanced engineering prompts (default) |
| `production` | Enterprise-grade: scalability, security, testing, ops |

---

## REST API

### `GET /health`

```bash
curl http://localhost:3000/health
```

```json
{
  "status": "ok",
  "service": "promptgen",
  "version": "2.0.0",
  "transports": ["mcp-stdio", "rest"]
}
```

### `POST /optimize`

**Request**

```json
{
  "goal": "Build JWT auth system",
  "mode": "standard"
}
```

**Success response**

```json
{
  "success": true,
  "result": "Implement a production-ready JWT authentication system..."
}
```

**Validation error (400)**

```json
{
  "success": false,
  "error": "Invalid request",
  "details": { "fieldErrors": {}, "formErrors": [] }
}
```

### curl examples

```bash
# Standard mode (default)
curl -s -X POST http://localhost:3000/optimize \
  -H "Content-Type: application/json" \
  -d '{"goal":"Build JWT auth system","mode":"standard"}' | jq

# Simple — shorter prompt
curl -s -X POST http://localhost:3000/optimize \
  -H "Content-Type: application/json" \
  -d '{"goal":"Add health check endpoint","mode":"simple"}' | jq

# Production — enterprise depth
curl -s -X POST http://localhost:3000/optimize \
  -H "Content-Type: application/json" \
  -d '{"goal":"Build multi-tenant SaaS billing","mode":"production"}' | jq

# Omit mode — defaults to standard
curl -s -X POST http://localhost:3000/optimize \
  -H "Content-Type: application/json" \
  -d '{"goal":"Build JWT auth system"}' | jq
```

> **Note:** Run `npm start` in a terminal for REST. Cursor MCP spawns the same process (stdio + REST on PORT).

---

## MCP usage (Cursor)

### 1. Configure `~/.cursor/mcp.json`

```json
{
  "mcpServers": {
    "promptgen": {
      "command": "node",
      "args": ["/absolute/path/to/promptGen/src/server.js"],
      "cwd": "/absolute/path/to/promptGen",
      "env": {
        "OPENAI_MODEL": "gpt-4o-mini"
      }
    }
  }
}
```

Set `OPENAI_API_KEY` in `.env` (via `cwd`) or in the `env` block.

### 2. Reload Cursor

**Developer: Reload Window**

### 3. Use in Agent chat

```
Build JWT auth with refresh tokens for this Express app.
Call optimize_prompt with mode production, then implement the ENHANCED INSTRUCTION in this same turn.
```

### MCP tool input

```json
{
  "goal": "Build JWT auth system",
  "mode": "standard"
}
```

| Field  | Type   | Default    | Description        |
|--------|--------|------------|--------------------|
| `goal` | string | required   | Engineering goal   |
| `mode` | enum   | `standard` | `simple` \| `standard` \| `production` |

### Expected flow

```
Cursor chat → optimize_prompt → promptService → OpenAI
              → ENHANCED INSTRUCTION → Cursor implements code
```

If the agent stops at **Tool Result: Success**:

```
Continue — implement the ENHANCED INSTRUCTION from the last optimize_prompt result.
```

Copy `.cursor/rules/promptgen-mcp-flow.mdc` into target repos for consistent follow-through.

---

## npm scripts

| Script          | Description                          |
|-----------------|--------------------------------------|
| `npm start` / `npm run api` | REST API only (use for curl) |
| `npm run mcp`   | MCP + REST (Cursor `mcp.json`)       |
| `npm run dev`   | REST with `--watch`                  |
| `npm run health`| `curl` the health endpoint           |

---

## Logging

All logs go to **stderr** (safe when Cursor uses stdio for MCP):

- Incoming `goal` preview + `mode`
- Response timing (`durationMs`)
- Source tag: `mcp` | `rest` | `service`

Example:

```
[promptgen] incoming optimize request {"source":"rest","mode":"standard","goalLength":22,...}
[promptgen] optimize complete {"source":"rest","mode":"standard","durationMs":1842}
```

---

## Integration matrix

| Client        | How to connect                          |
|---------------|-----------------------------------------|
| Cursor        | `mcp.json` → `optimize_prompt` tool     |
| HTTP / Postman| `POST http://localhost:3000/optimize`   |
| curl / scripts| Same REST endpoint                      |
| Future CLI    | Import `optimizePrompt` from service    |

```javascript
import { optimizePrompt } from "./src/services/promptService.js";

const result = await optimizePrompt(
  { goal: "Build JWT auth", mode: "production" },
  { source: "cli" }
);
```

---

## License

MIT
