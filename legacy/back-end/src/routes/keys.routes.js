import { Router } from "express";
import { getKeys, postKey } from "../controllers/keys.controller.js";

const router = Router();

router.get("/", getKeys);
router.post("/", postKey);

export default router;
