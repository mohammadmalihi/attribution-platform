import { Router } from "express";
import { getApps, postApp } from "../controllers/apps.controller.js";

const router = Router();

router.get("/", getApps);
router.post("/", postApp);

export default router;
