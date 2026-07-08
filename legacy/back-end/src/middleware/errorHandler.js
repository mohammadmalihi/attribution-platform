import { ApiError } from "../utils/ApiError.js";
import { env } from "../config/env.js";

export function errorHandler(error, _req, res, _next) {
  const statusCode = error instanceof ApiError ? error.statusCode : 500;
  const message = statusCode === 500 ? "Internal server error" : error.message;

  if (statusCode === 500) {
    console.error(error);
  }

  const body = { error: message };
  if (env.nodeEnv !== "production" && statusCode === 500) {
    body.detail = error.message;
  }

  res.status(statusCode).json(body);
}
