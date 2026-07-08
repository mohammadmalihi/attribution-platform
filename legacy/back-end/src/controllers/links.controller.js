import { asyncHandler } from "../utils/asyncHandler.js";
import * as linksService from "../services/links.service.js";

export const getLinks = asyncHandler(async (_req, res) => {
  res.json(await linksService.listLinks());
});

export const postLink = asyncHandler(async (req, res) => {
  const link = await linksService.createLink(req.body ?? {});
  res.status(201).json(link);
});
