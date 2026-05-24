/**
 * Planner Agent service — decomposes goals into dependency-aware task DAGs.
 * Stateless; runs on the cloud API (OpenAI).
 */

import OpenAI from "openai";
import { ValidationError } from "../utils/errors.js";
import { validatePlan, summarizeDependencyGraph } from "../utils/planValidation.js";
import { logger } from "../utils/logger.js";

const PLANNER_SYSTEM_PROMPT = `You are an elite software engineering planner agent.

Your task:
Decompose a high-level engineering goal into a dependency-aware DAG of small, executable tasks.

Rules:
- Think step-by-step internally, but output ONLY valid JSON — no code, no implementation.
- Each task must be small enough for a single worker agent to execute in one pass.
- Maintain strict dependency ordering via the "deps" array (task IDs that must finish first).
- Avoid overlapping responsibilities between tasks.
- Maximize parallel execution: independent tasks should share no dependencies.
- Titles must be actionable and include enough context for downstream execution.
- Do NOT write implementation code or file contents.
- Use task types such as: setup, database, api, auth, config, testing, integration, deployment.

Output JSON schema:
{
  "goal": "<original goal>",
  "tasks": [
    {
      "id": 1,
      "title": "<actionable task title>",
      "type": "<category>",
      "deps": [],
      "status": "PENDING"
    }
  ]
}

Every task must have status "PENDING".
Task ids must be unique positive integers starting from 1.
deps must only reference existing ids — never create cycles.`;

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

/**
 * Generate a dependency-aware task plan for an engineering goal.
 *
 * @param {string} goal
 * @param {{ source?: string }} [options]
 * @returns {Promise<{ goal: string, tasks: object[] }>}
 */
export async function generatePlan(goal, options = {}) {
  const source = options.source ?? "planner";
  const trimmedGoal = goal?.trim();

  if (!trimmedGoal || trimmedGoal.length < 3) {
    throw new ValidationError("goal must be at least 3 characters");
  }

  logger.logPlanRequest(trimmedGoal, source);
  const start = Date.now();

  const client = getClient();
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

  const response = await client.chat.completions.create({
    model,
    temperature: 0.4,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: PLANNER_SYSTEM_PROMPT },
      { role: "user", content: trimmedGoal },
    ],
  });

  const raw = response.choices[0]?.message?.content?.trim();
  if (!raw) {
    throw new Error("OpenAI returned an empty planner response.");
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Planner returned invalid JSON.");
  }

  const plan = validatePlan(parsed, trimmedGoal);
  const durationMs = Date.now() - start;

  logger.logPlanGenerated(plan, summarizeDependencyGraph(plan.tasks), durationMs, source);

  return plan;
}
