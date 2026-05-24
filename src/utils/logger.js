/**
 * MCP-safe logging — always writes to stderr so stdout stays free for JSON-RPC.
 */

function formatMeta(meta) {
  if (!meta || Object.keys(meta).length === 0) return "";
  return ` ${JSON.stringify(meta)}`;
}

export const logger = {
  info(message, meta) {
    console.error(`[promptgen] ${message}${formatMeta(meta)}`);
  },

  error(message, meta) {
    console.error(`[promptgen] ERROR ${message}${formatMeta(meta)}`);
  },

  /** Log an incoming optimization request. */
  logRequest(goal, mode, source = "unknown") {
    this.info("incoming optimize request", {
      source,
      mode,
      goalLength: goal?.length ?? 0,
      goalPreview: goal?.slice(0, 120),
    });
  },

  /** Log OpenAI / service completion (cloud API). */
  logTiming(mode, durationMs, source = "unknown") {
    this.info("optimize complete", { source, mode, durationMs });
  },

  /** Log Railway / cloud API round-trip latency (MCP wrapper). */
  logApiLatency(durationMs, meta = {}) {
    this.info("cloud API latency", { durationMs, ...meta });
  },

  /** Log MCP tool invocation. */
  logMcpToolCall(toolName, params) {
    this.info("MCP tool call", {
      tool: toolName,
      mode: params?.mode ?? "standard",
      goalPreview: params?.goal?.slice(0, 120),
    });
  },

  /** Log incoming planner request. */
  logPlanRequest(goal, source = "unknown") {
    this.info("incoming plan request", {
      source,
      goalLength: goal?.length ?? 0,
      goalPreview: goal?.slice(0, 120),
    });
  },

  /** Log generated plan summary and latency. */
  logPlanGenerated(plan, dependencyGraph, durationMs, source = "unknown") {
    this.info("plan generated", {
      source,
      goal: plan.goal,
      taskCount: plan.tasks.length,
      durationMs,
      dependencyGraph,
    });
  },

  /** Log planning latency (MCP cloud round-trip). */
  logPlanningLatency(durationMs, meta = {}) {
    this.info("planning latency", { durationMs, ...meta });
  },
};
