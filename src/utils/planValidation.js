/**
 * Validates planner DAG output: unique IDs, valid deps, no cycles.
 */

import { ValidationError } from "./errors.js";

export const TASK_STATES = ["PENDING", "RUNNING", "SUCCESS", "FAILED"];

/**
 * Detect circular dependencies via DFS.
 * @param {Array<{ id: number, deps: number[] }>} tasks
 */
export function detectCycle(tasks) {
  const graph = new Map(tasks.map((t) => [t.id, t.deps ?? []]));
  const visiting = new Set();
  const visited = new Set();

  function dfs(id) {
    if (visited.has(id)) return null;
    if (visiting.has(id)) return id;

    visiting.add(id);
    for (const dep of graph.get(id) ?? []) {
      const cycleAt = dfs(dep);
      if (cycleAt !== null) return cycleAt;
    }
    visiting.delete(id);
    visited.add(id);
    return null;
  }

  for (const { id } of tasks) {
    const cycleAt = dfs(id);
    if (cycleAt !== null) {
      return { cycleAt, message: `Circular dependency detected involving task ${cycleAt}` };
    }
  }

  return null;
}

/**
 * Validate and normalize a planner DAG.
 *
 * @param {unknown} raw
 * @param {string} goal
 * @returns {{ goal: string, tasks: Array<object> }}
 */
export function validatePlan(raw, goal) {
  if (!raw || typeof raw !== "object") {
    throw new ValidationError("Plan must be a JSON object");
  }

  const tasks = raw.tasks;
  if (!Array.isArray(tasks) || tasks.length === 0) {
    throw new ValidationError("Plan must include a non-empty tasks array");
  }

  const ids = new Set();
  const normalized = [];

  for (const task of tasks) {
    if (!task || typeof task !== "object") {
      throw new ValidationError("Each task must be an object");
    }

    const id = Number(task.id);
    if (!Number.isInteger(id) || id < 1) {
      throw new ValidationError(`Invalid task id: ${task.id}`);
    }

    if (ids.has(id)) {
      throw new ValidationError(`Duplicate task id: ${id}`);
    }
    ids.add(id);

    const title = String(task.title ?? "").trim();
    if (title.length < 3) {
      throw new ValidationError(`Task ${id} must have a title (min 3 characters)`);
    }

    const type = String(task.type ?? "task").trim();
    const deps = Array.isArray(task.deps) ? task.deps.map(Number) : [];

    for (const dep of deps) {
      if (!Number.isInteger(dep) || dep < 1) {
        throw new ValidationError(`Task ${id} has invalid dependency: ${dep}`);
      }
      if (dep === id) {
        throw new ValidationError(`Task ${id} cannot depend on itself`);
      }
    }

    const status = String(task.status ?? "PENDING").toUpperCase();
    if (!TASK_STATES.includes(status)) {
      throw new ValidationError(
        `Task ${id} has invalid status "${status}". Must be one of: ${TASK_STATES.join(", ")}`
      );
    }

    normalized.push({
      id,
      title,
      type,
      deps,
      status: "PENDING", // planner always emits PENDING; workers update later
    });
  }

  // All deps must reference existing task IDs
  for (const task of normalized) {
    for (const dep of task.deps) {
      if (!ids.has(dep)) {
        throw new ValidationError(
          `Task ${task.id} depends on unknown task id ${dep}`
        );
      }
    }
  }

  const cycle = detectCycle(normalized);
  if (cycle) {
    throw new ValidationError(cycle.message);
  }

  return {
    goal: String(raw.goal ?? goal).trim(),
    tasks: normalized.sort((a, b) => a.id - b.id),
  };
}

/** Return adjacency summary for logging. */
export function summarizeDependencyGraph(tasks) {
  return tasks.map((t) => ({
    id: t.id,
    title: t.title,
    deps: t.deps,
    parallelizable: t.deps.length === 0,
  }));
}
