import { Router } from "express";
import { getLinks, postLink } from "../controllers/links.controller.js";

const router = Router();

router.get("/", getLinks);
router.post("/", postLink);

export default router;
