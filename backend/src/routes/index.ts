import { Router } from "express";
import adminRoutes from "./admin.routes";
import userRoutes from "./user.routes";
import authRoutes from "./auth.routes";
import scheduleRoutes from "./schedule.routes";
import shareRoutes from "./share.routes";

const router = Router();

router.use("/auth", authRoutes);
router.use("/schedule", scheduleRoutes);
router.use("/v1", shareRoutes);
router.use("/admin", adminRoutes);
router.use("/user", userRoutes);

export default router;
