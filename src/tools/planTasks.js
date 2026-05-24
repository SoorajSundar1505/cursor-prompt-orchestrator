/**
 * MCP tool: plan_tasks
 *
 * Calls the cloud planner API via apiClient — returns a DAG task graph.
 */

import { planViaApi } from "../services/apiClient.js";
import { mcpPlanSchema } from "../utils/validation.js";
import { logger } from "../utils/logger.js";

export const toolName = "plan_tasks";

export const toolDescription =
  "Decompose a high-level engineering goal into a dependency-aware DAG of executable tasks. " +
  "Returns structured JSON with task ids, titles, types, deps, and PENDING status. " +
  "Use before execution when the goal spans multiple steps. Does not implement code — planning only.";

export const toolSchema = mcpPlanSchema;

/**
 * Format plan for Cursor agent consumption.
 */
export function formatPlanResult(plan) {
  const lines = [
    "PROMPTGEN PLANNER — TASK DAG",
    "",
    `Goal: ${plan.goal}`,
    `Tasks: ${plan.tasks.length}`,
    "",
    "Execute tasks in dependency order. Tasks with no shared blockers may run in parallel.",
    "",
    "--- TASK GRAPH (JSON) ---",
    JSON.stringify(plan, null, 2),
  ];
  return lines.join("\n");
}

/**
 * @param {{ goal: string }} params
 */
export async function handlePlanTasks({ goal }) {
  logger.logRequest(goal, "planner", "mcp");

  const plan = await planViaApi({ goal });

  return {
    content: [
      {
        type: "text",
        text: formatPlanResult(plan),
      },
    ],
  };
}
