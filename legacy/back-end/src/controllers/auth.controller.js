import { asyncHandler } from "../utils/asyncHandler.js";
import * as authService from "../services/auth.service.js";

export const postLogin = asyncHandler(async (req, res) => {
  const { email, password } = req.body ?? {};
  const result = await authService.login(email, password);
  res.json(result);
});

export const getMe = asyncHandler(async (req, res) => {
  const user = await authService.getUserById(req.user.sub);
  res.json(user);
});
