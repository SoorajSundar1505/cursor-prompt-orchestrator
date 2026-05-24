import { z } from "zod";
import { ValidationError } from "./errors.js";

export const PROMPT_MODES = ["simple", "standard", "production"];
export const DEFAULT_MODE = "standard";

const modeSchema = z.enum(PROMPT_MODES);

export const optimizeInputSchema = z.object({
  goal: z
    .string({ required_error: "goal is required" })
    .trim()
    .min(3, "goal must be at least 3 characters"),
  mode: modeSchema.default(DEFAULT_MODE),
});

/**
 * Parse and validate optimize input from REST body or MCP params.
 * @param {unknown} input
 * @returns {{ goal: string, mode: string }}
 */
export function parseOptimizeInput(input) {
  const result = optimizeInputSchema.safeParse(input ?? {});

  if (!result.success) {
    const details = result.error.flatten();
    throw new ValidationError("Invalid request", details);
  }

  return result.data;
}

/** Zod shape for MCP tool registration (includes defaults). */
export const mcpOptimizeSchema = {
  goal: z
    .string()
    .min(3, "Goal must be at least 3 characters.")
    .describe('Engineering goal, e.g. "Build JWT auth system".'),
  mode: modeSchema
    .default(DEFAULT_MODE)
    .describe(
      "Prompt depth: simple (concise), standard (balanced), production (enterprise-grade)."
    ),
};

export const planInputSchema = z.object({
  goal: z
    .string({ required_error: "goal is required" })
    .trim()
    .min(3, "goal must be at least 3 characters"),
});

/**
 * Parse planner input from REST body or MCP params.
 * @param {unknown} input
 * @returns {{ goal: string }}
 */
export function parsePlanInput(input) {
  const result = planInputSchema.safeParse(input ?? {});

  if (!result.success) {
    const details = result.error.flatten();
    throw new ValidationError("Invalid request", details);
  }

  return result.data;
}

/** Zod shape for plan_tasks MCP tool. */
export const mcpPlanSchema = {
  goal: z
    .string()
    .min(3, "Goal must be at least 3 characters.")
    .describe(
      'High-level engineering goal to decompose, e.g. "Build JWT auth system with refresh tokens".'
    ),
};
