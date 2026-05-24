/**
 * HTTP client for the cloud prompt optimization API (Railway).
 * Used by the local MCP wrapper — does not call OpenAI directly.
 */

import { logger } from "../utils/logger.js";

/** Production Railway backend — override with API_BASE_URL if needed. */
export const DEFAULT_RAILWAY_API_URL =
  "https://cursor-prompt-orchestrator-production.up.railway.app";

const DEFAULT_RETRIES = 3;
const RETRY_DELAY_MS = 500;
const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

export class ApiClientError extends Error {
  constructor(message, { statusCode, body } = {}) {
    super(message);
    this.name = "ApiClientError";
    this.statusCode = statusCode;
    this.body = body;
  }
}

function getBaseUrl() {
  const base = (
    process.env.API_BASE_URL?.trim() || DEFAULT_RAILWAY_API_URL
  ).replace(/\/$/, "");
  return base;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function parseJsonResponse(res) {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiClientError("Invalid JSON response from API", {
      statusCode: res.status,
      body: text,
    });
  }
}

/**
 * Generic POST to cloud API with retries.
 * @param {string} path - e.g. "/optimize" or "/plan"
 * @param {object} payload
 * @param {{ extract: (data: object) => unknown, label: string }} options
 */
async function postToCloudApi(path, payload, { extract, label }) {
  const baseUrl = getBaseUrl();
  const url = `${baseUrl}${path}`;
  const body = JSON.stringify(payload);

  let lastError;

  for (let attempt = 1; attempt <= DEFAULT_RETRIES; attempt++) {
    const start = Date.now();

    try {
      logger.info(`calling cloud API (${label})`, {
        url,
        attempt,
        goalPreview: payload?.goal?.slice(0, 80),
      });

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });

      const latencyMs = Date.now() - start;

      if (label === "plan") {
        logger.logPlanningLatency(latencyMs, { status: res.status, attempt });
      } else {
        logger.logApiLatency(latencyMs, { status: res.status, attempt });
      }

      const data = await parseJsonResponse(res);

      if (!res.ok) {
        const message =
          data.error || data.message || `API request failed (${res.status})`;

        if (RETRYABLE_STATUS.has(res.status) && attempt < DEFAULT_RETRIES) {
          lastError = new ApiClientError(message, {
            statusCode: res.status,
            body: data,
          });
          await sleep(RETRY_DELAY_MS * attempt);
          continue;
        }

        throw new ApiClientError(message, { statusCode: res.status, body: data });
      }

      return extract(data);
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (
          attempt < DEFAULT_RETRIES &&
          err.statusCode &&
          RETRYABLE_STATUS.has(err.statusCode)
        ) {
          lastError = err;
          await sleep(RETRY_DELAY_MS * attempt);
          continue;
        }
        throw err;
      }

      const latencyMs = Date.now() - start;
      logger.error(`cloud API network error (${label})`, {
        message: err.message,
        latencyMs,
        attempt,
      });

      lastError = new ApiClientError(`Network error: ${err.message}`);

      if (attempt < DEFAULT_RETRIES) {
        await sleep(RETRY_DELAY_MS * attempt);
        continue;
      }
    }
  }

  throw lastError ?? new ApiClientError(`Failed to reach cloud API (${label})`);
}

/**
 * POST /optimize on the cloud API.
 */
export async function optimizeViaApi({ goal, mode }) {
  return postToCloudApi(
    "/optimize",
    { goal, mode: mode ?? "standard" },
    {
      label: "optimize",
      extract(data) {
        if (!data.success || !data.result) {
          throw new ApiClientError(
            data.error || "API returned success=false or missing result",
            { body: data }
          );
        }
        return data.result;
      },
    }
  );
}

/**
 * POST /plan on the cloud API.
 */
export async function planViaApi({ goal }) {
  return postToCloudApi("/plan", { goal }, {
    label: "plan",
    extract(data) {
      if (!data.success || !data.plan) {
        throw new ApiClientError(
          data.error || "API returned success=false or missing plan",
          { body: data }
        );
      }
      return data.plan;
    },
  });
}

/**
 * GET /health — verify cloud API is reachable.
 */
export async function checkApiHealth() {
  const baseUrl = getBaseUrl();
  const res = await fetch(`${baseUrl}/health`);
  return parseJsonResponse(res);
}
