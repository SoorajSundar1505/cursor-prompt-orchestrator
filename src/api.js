/**
 * REST-only entry point (recommended for curl / Postman / external APIs).
 * Does not start MCP stdio — no conflict with port 3000 or terminal stdin.
 *
 * Usage: npm run api
 */

import dotenv from "dotenv";
dotenv.config();

import { createApp } from "./app.js";
import { logger } from "./utils/logger.js";

const app = createApp();
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  logger.info("REST API started", {
    health: `http://localhost:${PORT}/health`,
    optimize: `http://localhost:${PORT}/optimize`,
  });
});
