import { asyncHandler } from "../utils/asyncHandler.js";
import * as keysService from "../services/keys.service.js";

export const getKeys = asyncHandler(async (_req, res) => {
  res.json(await keysService.listKeys());
});

export const postKey = asyncHandler(async (req, res) => {
  const key = await keysService.createKey(req.body ?? {});
  res.status(201).json(key);
});
