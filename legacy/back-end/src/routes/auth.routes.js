import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { postLogin, getMe } from "../controllers/auth.controller.js";

const router = Router();

router.post("/login", postLogin);
router.get("/me", authenticate, getMe);

export default router;
