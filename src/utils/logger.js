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

  /** Log completion with elapsed milliseconds. */
  logTiming(mode, durationMs, source = "unknown") {
    this.info("optimize complete", { source, mode, durationMs });
  },
};
