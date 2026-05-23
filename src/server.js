/**
 * MCP + REST entry point (used by Cursor via mcp.json).
 *
 * For REST-only development/testing, use: npm run api
 */

import dotenv from "dotenv";
dotenv.config();

import { createApp } from "./app.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import {
  toolName,
  toolDescription,
  toolSchema,
  handleOptimizePrompt,
} from "./tools/optimizePrompt.js";
import { logger } from "./utils/logger.js";

const SERVER_INSTRUCTIONS = `promptgen MCP server — required workflow:

When the user asks to build, add, fix, or implement something:
1. Call optimize_prompt with goal and optional mode (simple | standard | production).
2. Read the ENHANCED INSTRUCTION section in the tool result.
3. In the SAME response, implement that instruction in the codebase.

Never treat "Tool Result: Success" as completion. Success means the prompt is ready; you must still write the code.`;

// REST API (shared with api.js)
const app = createApp();
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  logger.info("REST API listening (MCP process)", {
    health: `http://localhost:${PORT}/health`,
    optimize: `http://localhost:${PORT}/optimize`,
  });
});

// MCP (stdio)
const server = new McpServer(
  { name: "promptgen", version: "2.0.0" },
  { instructions: SERVER_INSTRUCTIONS }
);

server.registerTool(
  toolName,
  {
    title: "Optimize prompt (then implement)",
    description: toolDescription,
    inputSchema: toolSchema,
    annotations: {
      title: "Optimize prompt",
      readOnlyHint: false,
    },
  },
  async (params) => {
    try {
      return await handleOptimizePrompt(params);
    } catch (err) {
      logger.error("MCP tool error", { message: err.message });
      return {
        content: [
          {
            type: "text",
            text: `Error optimizing prompt: ${err.message}`,
          },
        ],
        isError: true,
      };
    }
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);

logger.info("MCP server ready", { transport: "stdio" });
