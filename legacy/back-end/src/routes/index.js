import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { checkConnection } from "../db/pool.js";
import authRoutes from "./auth.routes.js";
import reportsRoutes from "./reports.routes.js";
import appsRoutes from "./apps.routes.js";
import linksRoutes from "./links.routes.js";
import keysRoutes from "./keys.routes.js";

const router = Router();

router.get("/health", async (_req, res) => {
  let database = "down";
  try {
    database = (await checkConnection()) ? "up" : "down";
  } catch {
    database = "down";
  }
  res.json({ status: "ok", database });
});

router.use("/auth", authRoutes);
router.use("/", authenticate, reportsRoutes);
router.use("/apps", authenticate, appsRoutes);
router.use("/links", authenticate, linksRoutes);
router.use("/keys", authenticate, keysRoutes);

export default router;
