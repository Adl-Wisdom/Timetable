import { Router } from "express";
import { AuthController } from "../controllers/auth/AuthController";
import { authMiddleware } from "../middlewares/auth.middleware";
import { createRateLimiter } from "../middlewares/rateLimit.middleware";
import { env } from "../config/env";

const router = Router();

const authRateLimiter = createRateLimiter({
  windowMs: env.rateLimitAuthWindowMs,
  max: env.rateLimitAuthMax,
  message: "Too many authentication attempts. Please try again later.",
});

// Public routes
router.post("/login", authRateLimiter, AuthController.login);
router.post("/google", authRateLimiter, AuthController.googleLogin);
router.post(
  "/login-code/request",
  authRateLimiter,
  AuthController.requestLoginCode,
);
router.post(
  "/login-code/verify",
  authRateLimiter,
  AuthController.verifyLoginCode,
);

// Protected routes
router.get("/me", authMiddleware, AuthController.me);
router.post("/change-password", authMiddleware, AuthController.changePassword);

export default router;
