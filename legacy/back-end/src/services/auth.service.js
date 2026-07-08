import bcrypt from "bcryptjs";
import { query } from "../db/pool.js";
import { ApiError } from "../utils/ApiError.js";
import { signToken } from "../utils/token.js";

function toPublicUser(row) {
  return { id: row.id, name: row.name, email: row.email, role: row.role };
}

export async function login(email, password) {
  if (!email || !password) {
    throw ApiError.badRequest("Email and password are required");
  }

  const result = await query(
    "SELECT id, name, email, role, password_hash FROM users WHERE email = $1",
    [email.trim().toLowerCase()],
  );
  const row = result.rows[0];

  if (!row) {
    throw ApiError.unauthorized("Invalid email or password");
  }

  const valid = await bcrypt.compare(password, row.password_hash);
  if (!valid) {
    throw ApiError.unauthorized("Invalid email or password");
  }

  const user = toPublicUser(row);
  const token = signToken({ sub: user.id, email: user.email, role: user.role });
  return { token, user };
}

export async function getUserById(id) {
  const result = await query(
    "SELECT id, name, email, role FROM users WHERE id = $1",
    [id],
  );
  const row = result.rows[0];
  if (!row) {
    throw ApiError.notFound("User not found");
  }
  return toPublicUser(row);
}
