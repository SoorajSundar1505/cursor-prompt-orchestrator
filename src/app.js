/**
 * Cloud REST API (Express) — deployed to Railway.
 * OpenAI calls happen only here via promptService and plannerService.
 */

import express from "express";
import optimizeRouter, { optimizeHandler } from "./routes/optimize.js";
import planRouter, { planHandler } from "./routes/plan.js";

export function createApp() {
  const app = express();
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "promptgen-api",
      version: "3.1.0",
      role: "cloud",
      transports: ["rest"],
      features: ["optimize", "plan"],
    });
  });

  app.post("/optimize", optimizeHandler);
  app.use("/optimize", optimizeRouter);

  app.post("/plan", planHandler);
  app.use("/plan", planRouter);

  return app;
}
