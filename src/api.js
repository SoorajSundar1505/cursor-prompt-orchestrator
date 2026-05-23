/**
 * Cloud API entry point — deploy this to Railway.
 *
 * Usage: npm start  (Railway start command)
 */

import dotenv from "dotenv";
dotenv.config();

import { createApp } from "./app.js";
import { logger } from "./utils/logger.js";

if (!process.env.OPENAI_API_KEY) {
  logger.error("OPENAI_API_KEY is required for the cloud API");
  process.exit(1);
}

const app = createApp();
const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
  logger.info("Cloud API started", {
    port: PORT,
    health: `http://localhost:${PORT}/health`,
    optimize: `http://localhost:${PORT}/optimize`,
  });
});
