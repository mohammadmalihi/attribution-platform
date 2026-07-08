import { ApiError } from "../utils/ApiError.js";
import { verifyToken } from "../utils/token.js";

export function authenticate(req, _res, next) {
  const header = req.headers.authorization ?? "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    return next(ApiError.unauthorized("Missing bearer token"));
  }

  try {
    req.user = verifyToken(token);
    return next();
  } catch {
    return next(ApiError.unauthorized("Invalid or expired token"));
  }
}
