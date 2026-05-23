/**
 * Local MCP wrapper for Cursor (stdio only).
 *
 * Does NOT call OpenAI. Forwards optimize requests to the cloud API (Railway).
 *
 * Flow:
 *   Cursor → optimize_prompt → API_BASE_URL/optimize → OpenAI (on Railway) → result
 */

import dotenv from "dotenv";
dotenv.config();

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import {
  toolName,
  toolDescription,
  toolSchema,
  handleOptimizePrompt,
} from "./tools/optimizePrompt.js";
import { logger } from "./utils/logger.js";

const SERVER_INSTRUCTIONS = `promptgen MCP wrapper — cloud-backed workflow:

When the user asks to build, add, fix, or implement something:
1. Call optimize_prompt with goal and optional mode (simple | standard | production).
2. The tool calls the hosted Railway API and returns an ENHANCED INSTRUCTION.
3. In the SAME response, implement that instruction in the codebase.

Never treat "Tool Result: Success" as completion. Success means the prompt is ready; you must still write the code.`;

const server = new McpServer(
  { name: "promptgen", version: "3.0.0" },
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
    logger.logMcpToolCall(toolName, params);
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

logger.info("MCP wrapper ready", {
  transport: "stdio",
  apiBaseUrl: process.env.API_BASE_URL || "(not set)",
});
