# cursor-prompt-orchestrator (promptgen)

Cloud-hosted AI prompt optimization API (**Railway**) with a lightweight **local MCP wrapper** for Cursor.

## Architecture

```
Cursor Chat
    │
    ▼
Local MCP wrapper (stdio)          ← npm run mcp  ·  no OpenAI key locally
    │  optimize_prompt tool
    ▼
Railway Cloud API                  ← npm start / Railway deploy
    │  POST /optimize
    ▼
OpenAI
    │
    ▼
Enhanced prompt → Cursor agent implements code
```

### Orchestration roadmap

```
User Goal
    → Planner Agent (plan_tasks / POST /plan)
    → DAG Task Graph
    → Future Worker Agents
    → Future Repair Loop
```

The planner is **stateless** today — workers and repair are not implemented yet.

```mermaid
flowchart LR
  A[Cursor Chat] --> B[Local MCP wrapper]
  B -->|HTTP POST /optimize| C[Railway API]
  C --> D[OpenAI]
  D --> C
  C --> B
  B --> A
  A --> E[Code generation]
```

## Project structure

```
src/
├── api.js                    # Cloud API entry (Railway)
├── mcp.js                    # Local MCP wrapper (Cursor)
├── app.js                    # Express app
├── services/
│   ├── promptService.js      # OpenAI prompt optimization (cloud)
│   ├── plannerService.js     # Planner Agent — task DAG (cloud)
│   └── apiClient.js          # HTTP client (MCP → Railway)
├── tools/
│   ├── optimizePrompt.js     # optimize_prompt handler
│   └── planTasks.js          # plan_tasks handler
├── routes/
│   ├── optimize.js           # POST /optimize
│   └── plan.js               # POST /plan
└── utils/
    ├── logger.js
    ├── validation.js
    ├── planValidation.js     # DAG validation + cycle detection
    └── errors.js
railway.json                  # Railway deploy config
```

| Component | Runs on | OpenAI key? |
|-----------|---------|-------------|
| `src/api.js` | Railway / `npm run api` | Yes |
| `src/mcp.js` | Your Mac (Cursor) | No — uses `API_BASE_URL` |

---

## Environment variables

### Railway (cloud API)

| Variable | Required | Description |
|----------|----------|-------------|
| `OPENAI_API_KEY` | yes | OpenAI API key |
| `OPENAI_MODEL` | no | Default `gpt-4o-mini` |
| `PORT` | no | Set automatically by Railway |

### Local MCP wrapper (Cursor)

| Variable | Required | Description |
|----------|----------|-------------|
| `API_BASE_URL` | yes | Railway public URL, e.g. `https://your-app.up.railway.app` |

---

## Railway deployment

### 1. Push to GitHub

```bash
git remote add origin https://github.com/SoorajSundar1505/cursor-prompt-orchestrator.git
git push -u origin master
```

### 2. Create Railway project

1. Go to [railway.app](https://railway.app) → **New Project**
2. **Deploy from GitHub repo** → select `cursor-prompt-orchestrator`
3. Railway detects Node.js via Nixpacks (`railway.json` sets `npm start`)

### 3. Set variables

In **Railway → your service → Variables**:

```
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
```

### 4. Generate public URL

**Settings → Networking → Generate Domain**

Example: `https://cursor-prompt-orchestrator-production.up.railway.app`

### 5. Verify deployment

```bash
curl https://YOUR-RAILWAY-URL.up.railway.app/health
```

```json
{
  "status": "ok",
  "service": "promptgen-api",
  "version": "3.0.0",
  "role": "cloud"
}
```

```bash
curl -X POST https://YOUR-RAILWAY-URL.up.railway.app/optimize \
  -H "Content-Type: application/json" \
  -d '{"goal":"Build auth system","mode":"standard"}'
```

---

## Local development

### Cloud API (local)

```bash
npm install
cp .env.example .env
# Set OPENAI_API_KEY in .env

npm run api
```

### MCP wrapper (local, against local API)

```bash
# Terminal 1
npm run api

# .env or mcp.json
API_BASE_URL=http://localhost:3000

# Terminal 2 — test MCP starts
npm run mcp
```

### MCP wrapper (against Railway)

```bash
API_BASE_URL=https://YOUR-RAILWAY-URL.up.railway.app npm run mcp
```

---

## Cursor MCP configuration

Edit `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "promptgen": {
      "command": "node",
      "args": ["/Users/suraj/Documents/promptGen/src/mcp.js"],
      "cwd": "/Users/suraj/Documents/promptGen",
      "env": {
        "API_BASE_URL": "https://YOUR-RAILWAY-URL.up.railway.app"
      }
    }
  }
}
```

Reload Cursor: **Developer: Reload Window**

### Use in Agent chat

```
Build JWT auth for this Express app.
Call optimize_prompt with mode standard, then implement the ENHANCED INSTRUCTION in this same turn.
```

---

## REST API reference

### `GET /health`

```bash
curl http://localhost:3000/health
```

### `POST /optimize`

**Request**

```json
{
  "goal": "Build auth system",
  "mode": "standard"
}
```

**Response**

```json
{
  "success": true,
  "result": "1. Objective\n..."
}
```

**Modes:** `simple` | `standard` (default) | `production`

### `POST /plan`

Decompose a goal into a dependency-aware task DAG.

**Request**

```json
{
  "goal": "Build JWT auth system with refresh tokens"
}
```

**Response**

```json
{
  "success": true,
  "plan": {
    "goal": "Build JWT auth system with refresh tokens",
    "tasks": [
      {
        "id": 1,
        "title": "Initialize Express project with auth module structure",
        "type": "setup",
        "deps": [],
        "status": "PENDING"
      },
      {
        "id": 2,
        "title": "Create User model and refresh token schema",
        "type": "database",
        "deps": [1],
        "status": "PENDING"
      },
      {
        "id": 3,
        "title": "Implement JWT access + refresh token endpoints",
        "type": "auth",
        "deps": [2],
        "status": "PENDING"
      }
    ]
  }
}
```

**Task states:** `PENDING` | `RUNNING` | `SUCCESS` | `FAILED` (planner emits `PENDING`; workers update later)

### curl examples

```bash
# Local
curl -X POST http://localhost:3000/optimize \
  -H "Content-Type: application/json" \
  -d '{"goal":"Build auth system","mode":"standard"}'

# Railway
curl -X POST https://YOUR-RAILWAY-URL.up.railway.app/optimize \
  -H "Content-Type: application/json" \
  -d '{"goal":"Build auth system","mode":"production"}'
# Railway — plan
curl -X POST https://YOUR-RAILWAY-URL.up.railway.app/plan \
  -H "Content-Type: application/json" \
  -d '{"goal":"Build JWT auth system with refresh tokens"}'
```

---

## Planner Agent

### DAG execution model

1. **Decompose** — `POST /plan` or MCP `plan_tasks` turns a goal into a task graph.
2. **Order** — Tasks with empty `deps` run first; others wait until dependencies complete.
3. **Parallelize** — Tasks sharing no dependency chain can run concurrently.
4. **Execute** — (Future) worker agents consume individual tasks.
5. **Repair** — (Future) failed tasks trigger a self-healing loop.

### Validation

The planner output is validated before returning:

- Unique task IDs
- All `deps` reference existing tasks
- No circular dependencies (DFS cycle detection)
- All tasks start as `PENDING`

### MCP: `plan_tasks`

```
Plan the build: JWT auth with refresh tokens for this Express app.
Use plan_tasks, then execute tasks in dependency order.
```

**Input**

```json
{ "goal": "Build JWT auth system with refresh tokens" }
```

Registered alongside `optimize_prompt` in the local MCP wrapper (`src/mcp.js`).

---

## npm scripts

| Script | Description |
|--------|-------------|
| `npm start` | Cloud API (Railway start command) |
| `npm run api` | Cloud API locally |
| `npm run mcp` | Local MCP wrapper for Cursor |
| `npm run dev` | Cloud API with watch |
| `npm run dev:mcp` | MCP wrapper with watch |

---

## Logging

All logs use **stderr** (MCP-safe).

| Event | Where |
|-------|--------|
| Incoming goal + mode | Cloud API & MCP |
| Planner goals + task count | Cloud (`plannerService`) |
| Dependency graph summary | Cloud (`planValidation`) |
| Planning latency | Cloud & MCP (`apiClient`) |
| OpenAI latency | Cloud (`promptService`) |
| Railway API latency | MCP (`apiClient`) |
| MCP tool calls | MCP wrapper |

---

## Science & Evaluation Checklist

A project is only **applied science** if it can be measured and optimized.

- [ ] **LLM-as-a-Judge Framework:** Document your evaluation pipeline where a stronger model (e.g., GPT-4o) grades the output of your optimized prompts vs. a baseline. Include your **Evaluation Rubric** (e.g., Code Correctness, Adherence to Constraints, Hallucination Rate).

- [ ] **Task Success Rate (TSR):** For your planner-agent, define a **Success** metric. Don't just say "it works"—measure what percentage of high-level goals were successfully decomposed and executed without human intervention.

- [ ] **Trajectory Efficiency:** Track the **reasoning path.** How many tool calls or agent steps were required? Provide a comparison showing how your planner-agent architecture reduced redundant steps compared to a linear agent.

- [ ] **Error Recovery Analysis:** Specifically document how your system handles **Plan Failures.** Include a **Failure Matrix** showing which steps (Decomposition vs. Execution) fail most often and how the self-healing repair loop addresses them.

- [ ] **Cost & Latency Benchmarks:** Provide a table comparing the token usage and response latency of different model combinations (e.g., Claude 3.5 Sonnet for planning vs. Llama 3 for execution).

- [ ] **Calibration with Human-in-the-Loop:** Mention if you manually audited a **Golden Dataset** of 50 tasks to calibrate your LLM-judge's accuracy against your own expert judgment.

---

## GitHub repository

https://github.com/SoorajSundar1505/cursor-prompt-orchestrator

---

## License

MIT
