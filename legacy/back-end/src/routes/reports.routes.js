import { Router } from "express";
import {
  getMetrics,
  getTimeseries,
  getSources,
  getRetention,
  getFunnel,
} from "../controllers/reports.controller.js";

const router = Router();

router.get("/metrics", getMetrics);
router.get("/metrics/timeseries", getTimeseries);
router.get("/attribution/sources", getSources);
router.get("/retention", getRetention);
router.get("/funnel", getFunnel);

export default router;
