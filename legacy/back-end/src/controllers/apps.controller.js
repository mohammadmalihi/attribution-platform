import { asyncHandler } from "../utils/asyncHandler.js";
import * as appsService from "../services/apps.service.js";

export const getApps = asyncHandler(async (_req, res) => {
  res.json(await appsService.listApps());
});

export const postApp = asyncHandler(async (req, res) => {
  const app = await appsService.createApp(req.body ?? {});
  res.status(201).json(app);
});
