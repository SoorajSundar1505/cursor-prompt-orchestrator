/**
 * Cloud REST API (Express) — deployed to Railway.
 * OpenAI calls happen only here via promptService.
 */

import express from "express";
import optimizeRouter, { optimizeHandler } from "./routes/optimize.js";

export function createApp() {
  const app = express();
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "promptgen-api",
      version: "3.0.0",
      role: "cloud",
      transports: ["rest"],
    });
  });

  app.post("/optimize", optimizeHandler);
  app.use("/optimize", optimizeRouter);

  return app;
}
