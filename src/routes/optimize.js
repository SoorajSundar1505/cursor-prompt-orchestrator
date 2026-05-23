import { Router } from "express";
import { optimizePrompt } from "../services/promptService.js";
import { parseOptimizeInput } from "../utils/validation.js";
import { AppError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";

/**
 * POST /optimize
 * Body: { "goal": "...", "mode": "standard" }
 */
export async function optimizeHandler(req, res) {
  try {
    const { goal, mode } = parseOptimizeInput(req.body);
    const result = await optimizePrompt({ goal, mode }, { source: "cloud-api" });

    res.json({ success: true, result });
  } catch (err) {
    if (err.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        error: err.message,
        details: err.details,
      });
    }

    if (err instanceof AppError) {
      return res.status(err.statusCode).json({
        success: false,
        error: err.message,
      });
    }

    logger.error("REST /optimize failed", { message: err.message });
    res.status(502).json({
      success: false,
      error: "Failed to optimize prompt",
    });
  }
}

const router = Router();
router.post("/", optimizeHandler);

export default router;
