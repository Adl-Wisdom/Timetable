import { Router } from "express";
import {
  apiKeyMiddleware,
  requireApiScope,
} from "../middlewares/apiKey.middleware";
import { createRateLimiter } from "../middlewares/rateLimit.middleware";
import { env } from "../config/env";
import { ShareApiController } from "../controllers/share/ShareApiController";

const router = Router();
const controller = new ShareApiController();

const shareRateLimiter = createRateLimiter({
  windowMs: env.rateLimitApiKeyWindowMs,
  max: env.rateLimitApiKeyMax,
  keyGenerator: (req) =>
    req.apiKey?.id
      ? `apikey:${req.apiKey.id}`
      : `ip:${req.ip || req.socket.remoteAddress || "unknown"}`,
  message: "API rate limit exceeded. Please slow down your requests.",
});

router.use(apiKeyMiddleware);
router.use(shareRateLimiter);

router.get("/me", controller.me);
router.get("/schedule", requireApiScope("schedule"), controller.schedule);
router.get("/students", requireApiScope("students"), controller.students);
router.get("/teachers", requireApiScope("teachers"), controller.teachers);
router.get("/groups", requireApiScope("groups"), controller.groups);
router.get("/subjects", requireApiScope("subjects"), controller.subjects);
router.get("/attendance", requireApiScope("attendance"), controller.attendance);
router.get("/grades", requireApiScope("grades"), controller.grades);

export default router;
