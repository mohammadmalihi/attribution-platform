import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { query } from "../db/pool.js";
import { ApiError } from "../utils/ApiError.js";

export async function listKeys() {
  const result = await query(
    `SELECT
       id,
       label,
       key_preview AS "keyPreview",
       scope,
       to_char(created_at, 'YYYY-MM-DD') AS "createdAt",
       to_char(last_used, 'YYYY-MM-DD') AS "lastUsed"
     FROM app_keys
     ORDER BY created_at`,
  );

  return result.rows.map((row) => ({
    id: row.id,
    label: row.label,
    keyPreview: row.keyPreview,
    scope: row.scope,
    createdAt: row.createdAt,
    lastUsed: row.lastUsed ?? null,
  }));
}

export async function createKey({ label, scope = "read" }) {
  if (!label) {
    throw ApiError.badRequest("label is required");
  }

  const appResult = await query("SELECT id FROM apps ORDER BY created_at LIMIT 1");
  const appId = appResult.rows[0]?.id;
  if (!appId) {
    throw ApiError.badRequest("No app available to attach the key to");
  }

  const raw = `ak_${scope}_${randomBytes(18).toString("hex")}`;
  const keyHash = await bcrypt.hash(raw, 10);
  const preview = `${raw.slice(0, 8)}••••${raw.slice(-4)}`;

  const result = await query(
    `INSERT INTO app_keys (app_id, label, key_hash, key_preview, scope)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, label, key_preview AS "keyPreview", scope, to_char(created_at, 'YYYY-MM-DD') AS "createdAt"`,
    [appId, label, keyHash, preview, scope],
  );

  return { ...result.rows[0], lastUsed: null, key: raw };
}
