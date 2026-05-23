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
│   ├── promptService.js      # OpenAI logic (cloud only)
│   └── apiClient.js          # HTTP client (MCP → Railway)
├── tools/
│   └── optimizePrompt.js     # optimize_prompt handler
├── routes/
│   └── optimize.js           # POST /optimize
└── utils/
    ├── logger.js
    ├── validation.js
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
```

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
| OpenAI latency | Cloud (`promptService`) |
| Railway API latency | MCP (`apiClient`) |
| MCP tool calls | MCP wrapper |

---

## GitHub repository

https://github.com/SoorajSundar1505/cursor-prompt-orchestrator

---

## License

MIT
