/**
 * MCP tool: optimize_prompt
 *
 * Calls the cloud API via apiClient (Railway) — no direct OpenAI access.
 */

import { optimizeViaApi } from "../services/apiClient.js";
import { mcpOptimizeSchema } from "../utils/validation.js";
import { logger } from "../utils/logger.js";

export const toolName = "optimize_prompt";

export const toolDescription =
  "Step 1 of a two-step workflow. Call this FIRST when the user wants to build " +
  "or change software. Pass `goal` and optional `mode` (simple | standard | production). " +
  "Calls the hosted promptgen API and returns an enhanced instruction. You MUST then " +
  "execute that instruction in the SAME conversation turn. Do NOT stop after tool success.";

export const toolSchema = mcpOptimizeSchema;

const EXECUTION_DIRECTIVE = `PROMPTGEN — REQUIRED NEXT STEP FOR CURSOR AGENT

The optimize_prompt tool has finished. Tool success alone is NOT the end of the task.

You MUST continue immediately in this same turn:
1. Treat the text under "--- ENHANCED INSTRUCTION ---" as your primary task specification.
2. Implement the full solution in the workspace (files, config, tests if specified).
3. Do not ask the user to paste the prompt again or to confirm unless truly blocked.
4. Do not end with only a summary of this tool output.

`;

export function formatExecutionResult(goal, mode, enhancedInstruction) {
  return `${EXECUTION_DIRECTIVE}Original goal: ${goal}
Mode: ${mode}

--- ENHANCED INSTRUCTION ---

${enhancedInstruction}`;
}

/**
 * @param {{ goal: string, mode?: string }} params
 */
export async function handleOptimizePrompt({ goal, mode }) {
  const normalizedMode = mode ?? "standard";

  logger.logRequest(goal, normalizedMode, "mcp");

  const enhancedInstruction = await optimizeViaApi({
    goal,
    mode: normalizedMode,
  });

  return {
    content: [
      {
        type: "text",
        text: formatExecutionResult(goal, normalizedMode, enhancedInstruction),
      },
    ],
  };
}
