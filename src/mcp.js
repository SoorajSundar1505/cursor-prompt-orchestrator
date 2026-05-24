/**
 * Local MCP wrapper for Cursor (stdio only).
 *
 * Forwards requests to the Railway cloud API — no direct OpenAI calls.
 */

import dotenv from "dotenv";
dotenv.config();

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import {
  toolName as optimizeToolName,
  toolDescription as optimizeToolDescription,
  toolSchema as optimizeToolSchema,
  handleOptimizePrompt,
} from "./tools/optimizePrompt.js";
import {
  toolName as planToolName,
  toolDescription as planToolDescription,
  toolSchema as planToolSchema,
  handlePlanTasks,
} from "./tools/planTasks.js";
import { logger } from "./utils/logger.js";

const SERVER_INSTRUCTIONS = `promptgen MCP wrapper — cloud-backed orchestration:

Tools:
1. plan_tasks — Decompose a goal into a dependency-aware task DAG (planning only).
2. optimize_prompt — Turn a goal into an enhanced coding instruction, then implement it.

Workflow for complex goals:
- Call plan_tasks first to get the task graph.
- Execute tasks in dependency order (parallelize where deps allow).
- Use optimize_prompt per task when a detailed execution prompt is needed.

Never treat tool success as completion — implement the work in the codebase.`;

const server = new McpServer(
  { name: "promptgen", version: "3.1.0" },
  { instructions: SERVER_INSTRUCTIONS }
);

function registerTool(name, config, handler) {
  server.registerTool(name, config, async (params) => {
    logger.logMcpToolCall(name, params);
    try {
      return await handler(params);
    } catch (err) {
      logger.error("MCP tool error", { tool: name, message: err.message });
      return {
        content: [{ type: "text", text: `Error in ${name}: ${err.message}` }],
        isError: true,
      };
    }
  });
}

registerTool(
  optimizeToolName,
  {
    title: "Optimize prompt (then implement)",
    description: optimizeToolDescription,
    inputSchema: optimizeToolSchema,
    annotations: { title: "Optimize prompt", readOnlyHint: false },
  },
  handleOptimizePrompt
);

registerTool(
  planToolName,
  {
    title: "Plan tasks (DAG)",
    description: planToolDescription,
    inputSchema: planToolSchema,
    annotations: { title: "Plan tasks", readOnlyHint: true },
  },
  handlePlanTasks
);

const transport = new StdioServerTransport();
await server.connect(transport);

logger.info("MCP wrapper ready", {
  transport: "stdio",
  apiBaseUrl: process.env.API_BASE_URL || "(Railway default)",
  tools: [optimizeToolName, planToolName],
});
