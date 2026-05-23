/**
 * Shared prompt optimization service.
 * Used by MCP tools, REST API, CLI, and future orchestrators.
 */

import OpenAI from "openai";
import { PROMPT_MODES, DEFAULT_MODE } from "../utils/validation.js";
import { ValidationError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";

const CORE_SYSTEM_PROMPT = `You are an elite AI engineering prompt optimizer.

Your task:
Transform a user's software engineering goal into a practical coding instruction for Cursor AI.

Rules:
- Match complexity to the user's request.
- Do NOT over-engineer simple tasks.
- Keep prompts concise unless the task is clearly large-scale.
- Avoid unnecessary:
  - testing requirements
  - enterprise architecture
  - scalability discussions
  - browser compatibility notes
  - production infrastructure
  - Docker/Kubernetes
  - Redis/databases
  unless explicitly requested.

Output format (use these four sections as headings):
1. Objective
2. Required files/components
3. Implementation requirements
4. Expected outcome

Always optimize for Cursor execution quality and developer productivity.
Return only the optimized prompt — no meta-commentary about your process.`;

const MODE_INSTRUCTIONS = {
  simple: `${CORE_SYSTEM_PROMPT}

Active mode: SIMPLE
- Short, implementation-focused prompts.
- For simple frontend tasks: keep total output under 150 words; avoid backend complexity.
- Skip enterprise patterns, heavy testing mandates, and infra unless the goal requires them.`,

  standard: `${CORE_SYSTEM_PROMPT}

Active mode: STANDARD
- Balanced engineering prompts — structured but not bloated.
- For medium backend tasks: provide structured implementation guidance with only relevant architecture.
- Include testing, security, or persistence only when the goal implies them.`,

  production: `${CORE_SYSTEM_PROMPT}

Active mode: PRODUCTION
- Enterprise-grade architecture prompts with appropriate depth.
- Provide detailed, scalable engineering instructions: security, testing, observability,
  deployment, and operational concerns where relevant to the goal.`,
};

let _client;

function getClient() {
  if (!_client) {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not set in the environment.");
    }
    _client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return _client;
}

function normalizeMode(mode) {
  const value = mode ?? DEFAULT_MODE;
  if (!PROMPT_MODES.includes(value)) {
    throw new ValidationError(
      `Invalid mode "${value}". Must be one of: ${PROMPT_MODES.join(", ")}`
    );
  }
  return value;
}

/**
 * Optimize an engineering goal into an enhanced prompt.
 *
 * @param {{ goal: string, mode?: string }} params
 * @param {{ source?: string }} [options] - e.g. "mcp", "rest"
 * @returns {Promise<string>} Enhanced prompt text
 */
export async function optimizePrompt({ goal, mode }, options = {}) {
  const source = options.source ?? "service";
  const normalizedMode = normalizeMode(mode);
  const trimmedGoal = goal?.trim();

  if (!trimmedGoal || trimmedGoal.length < 3) {
    throw new ValidationError("goal must be at least 3 characters");
  }

  logger.logRequest(trimmedGoal, normalizedMode, source);
  const start = Date.now();

  const client = getClient();
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const temperature =
    normalizedMode === "simple" ? 0.5 : normalizedMode === "production" ? 0.65 : 0.6;

  const response = await client.chat.completions.create({
    model,
    temperature,
    messages: [
      { role: "system", content: MODE_INSTRUCTIONS[normalizedMode] },
      { role: "user", content: trimmedGoal },
    ],
  });

  const text = response.choices[0]?.message?.content?.trim();

  if (!text) {
    throw new Error("OpenAI returned an empty response.");
  }

  logger.logTiming(normalizedMode, Date.now() - start, source);
  return text;
}

export { PROMPT_MODES, DEFAULT_MODE };
