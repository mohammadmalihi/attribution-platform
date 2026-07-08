import { asyncHandler } from "../utils/asyncHandler.js";
import { rangeToDays } from "../utils/range.js";
import * as reports from "../services/reports.service.js";

export const getMetrics = asyncHandler(async (req, res) => {
  const days = rangeToDays(req.query.range);
  res.json(await reports.getMetricCards(days));
});

export const getTimeseries = asyncHandler(async (req, res) => {
  const days = rangeToDays(req.query.range);
  res.json(await reports.getConversionSeries(days));
});

export const getSources = asyncHandler(async (req, res) => {
  const days = rangeToDays(req.query.range);
  res.json(await reports.getSourceBreakdown(days));
});

export const getRetention = asyncHandler(async (_req, res) => {
  res.json(await reports.getRetention());
});

export const getFunnel = asyncHandler(async (_req, res) => {
  res.json(await reports.getFunnel());
});
