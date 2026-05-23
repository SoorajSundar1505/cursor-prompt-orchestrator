/**
 * Shared Express application — used by REST-only (api.js) and MCP+REST (server.js).
 */

import express from "express";
import optimizeRouter, { optimizeHandler } from "./routes/optimize.js";

export function createApp() {
  const app = express();
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "promptgen",
      version: "2.0.0",
      transports: ["rest"],
    });
  });

  // Explicit route (avoids router mount edge cases)
  app.post("/optimize", optimizeHandler);

  // Router alias: POST /optimize/ also works
  app.use("/optimize", optimizeRouter);

  return app;
}
