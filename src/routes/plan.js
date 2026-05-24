import { Router } from "express";
import { generatePlan } from "../services/plannerService.js";
import { parsePlanInput } from "../utils/validation.js";
import { AppError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";

/**
 * POST /plan
 * Body: { "goal": "Build JWT auth system with refresh tokens" }
 */
export async function planHandler(req, res) {
  try {
    const { goal } = parsePlanInput(req.body);
    const plan = await generatePlan(goal, { source: "cloud-api" });

    res.json({ success: true, plan });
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

    logger.error("REST /plan failed", { message: err.message });
    res.status(502).json({
      success: false,
      error: "Failed to generate plan",
    });
  }
}

const router = Router();
router.post("/", planHandler);

export default router;
