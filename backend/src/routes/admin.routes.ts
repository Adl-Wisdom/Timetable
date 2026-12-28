import { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware";
import {
  requirePermission,
  requireRole,
} from "../middlewares/access-control.middleware";
import { Role } from "@prisma/client";
import { AdminStudentController } from "../controllers/admin/AdminStudentController";
import { AdminStudentService } from "../services/admin/AdminStudentService";
import { AdminTeacherController } from "../controllers/admin/AdminTeacherController";
import { AdminTeacherService } from "../services/admin/AdminTeacherService";
import { AdminScheduleController } from "../controllers/admin/AdminScheduleController";
import { AdminScheduleService } from "../services/admin/AdminScheduleService";
import { AdminAttendanceController } from "../controllers/admin/AdminAttendanceController";
import { AdminAttendanceService } from "../services/admin/AdminAttendanceService";
import { AdminSubjectController } from "../controllers/admin/AdminSubjectController";
import { AdminSubjectService } from "../services/admin/AdminSubjectService";
import { AdminGroupController } from "../controllers/admin/AdminGroupController";
import { AdminGroupService } from "../services/admin/AdminGroupService";
import { AdminLessonController } from "../controllers/admin/AdminLessonController";
import { AdminLessonService } from "../services/admin/AdminLessonService";
import { AdminCohortController } from "../controllers/admin/AdminCohortController";
import { AdminCohortService } from "../services/admin/AdminCohortService";
import { AdminParentGroupController } from "../controllers/admin/AdminParentGroupController";
import { AdminParentGroupService } from "../services/admin/AdminParentGroupService";
import { AdminPurgeController } from "../controllers/admin/AdminPurgeController";
import { AdminMonthlyScheduleController } from "../controllers/admin/AdminMonthlyScheduleController";
import { AdminMonthlyScheduleService } from "../services/admin/AdminMonthlyScheduleService";
import { AdminAiScheduleController } from "../controllers/admin/AdminAiScheduleController";
import { AIScheduleGeneratorService } from "../services/scheduling/AIScheduleGeneratorService";
import { AdminAiGroupsController } from "../controllers/admin/AdminAiGroupsController";
import { AiGroupLayoutService } from "../services/scheduling/AiGroupLayoutService";
import { AdminRoomsController } from "../controllers/admin/AdminRoomsController";
import { AdminRoomsService } from "../services/admin/AdminRoomsService";
import { AdminTimeSlotsController } from "../controllers/admin/AdminTimeSlotsController";
import { AdminTimeSlotsService } from "../services/admin/AdminTimeSlotsService";
import { AdminHolidayController } from "../controllers/admin/AdminHolidayController";
import { AdminDepartmentController } from "../controllers/admin/AdminDepartmentController";
import { AdminStatsController } from "../controllers/admin/AdminStatsController";
import { AdminStatsService } from "../services/admin/AdminStatsService";
import { AdminAccessControlController } from "../controllers/admin/AdminAccessControlController";
import { AdminAccessControlService } from "../services/admin/AdminAccessControlService";
import { AdminAttendanceGradesController } from "../controllers/admin/AdminAttendanceGradesController";
import { AdminAttendanceGradesService } from "../services/admin/AdminAttendanceGradesService";
import { AdminApiKeyController } from "../controllers/admin/AdminApiKeyController";
import { ApiKeyService } from "../services/api-keys/ApiKeyService";
import { AdminUserController } from "../controllers/admin/AdminUserController";
import { createRateLimiter } from "../middlewares/rateLimit.middleware";
import { env } from "../config/env";

const router = Router();

const PANEL_ROLES: Role[] = [
  Role.SUPER_ADMIN,
  Role.ADMIN,
  Role.MANAGER,
  Role.TEACHER,
];
const ADMIN_ROLES: Role[] = [Role.SUPER_ADMIN, Role.ADMIN];

const aiRateLimiter = createRateLimiter({
  windowMs: env.rateLimitAiWindowMs,
  max: env.rateLimitAiMax,
  keyGenerator: (req) =>
    req.user?.id
      ? `ai:${req.user.id}`
      : `ai-ip:${req.ip || req.socket.remoteAddress || "unknown"}`,
  message: "Too many AI scheduling requests. Please wait a moment.",
});

router.use(authMiddleware);
router.use(requireRole(PANEL_ROLES));

// Verify endpoint - validates token and returns user info
router.get("/verify", (req, res) => {
  // If we reach here, token is valid (checked by authMiddleware)
  res.json({
    success: true,
    data: {
      user: req.user,
    },
  });
});

const adminStudentController = new AdminStudentController(
  new AdminStudentService(),
);
const adminTeacherController = new AdminTeacherController(
  new AdminTeacherService(),
);
const adminScheduleController = new AdminScheduleController(
  new AdminScheduleService(),
);
const adminAttendanceController = new AdminAttendanceController(
  new AdminAttendanceService(),
);
const adminSubjectController = new AdminSubjectController(
  new AdminSubjectService(),
);
const adminGroupController = new AdminGroupController(new AdminGroupService());
const adminCohortController = new AdminCohortController(
  new AdminCohortService(),
);
const adminLessonController = new AdminLessonController(
  new AdminLessonService(),
);
const adminParentGroupController = new AdminParentGroupController(
  new AdminParentGroupService(),
);
const adminPurgeController = new AdminPurgeController();
const adminMonthlyScheduleService = new AdminMonthlyScheduleService();
const adminMonthlyScheduleController = new AdminMonthlyScheduleController(
  adminMonthlyScheduleService,
);
const adminAiScheduleController = new AdminAiScheduleController(
  new AIScheduleGeneratorService(),
  adminMonthlyScheduleService,
);
const adminAiGroupsController = new AdminAiGroupsController(
  new AiGroupLayoutService(),
);
const adminRoomsController = new AdminRoomsController(new AdminRoomsService());
const adminTimeSlotsController = new AdminTimeSlotsController(
  new AdminTimeSlotsService(),
);
const adminHolidayController = new AdminHolidayController();
const adminDepartmentController = new AdminDepartmentController();
const adminStatsController = new AdminStatsController(new AdminStatsService());
const adminAccessControlController = new AdminAccessControlController(
  new AdminAccessControlService(),
);
const adminAttendanceGradesController = new AdminAttendanceGradesController(
  new AdminAttendanceGradesService(),
);

// Dashboard statistics
router.get("/stats/summary", adminStatsController.summary);
router.get("/stats/user-activity", adminStatsController.userActivity);
router.get("/stats/login-status", adminStatsController.loginStatus);

// Access control (RBAC)
router.get(
  "/access-control",
  requireRole(ADMIN_ROLES),
  adminAccessControlController.getMatrix,
);
router.patch(
  "/access-control/toggle",
  requireRole(ADMIN_ROLES),
  adminAccessControlController.toggle,
);

// Panel Users management (Super Admin only)
const adminUserController = new AdminUserController();
router.get("/users", requireRole(Role.SUPER_ADMIN), adminUserController.list);
router.post("/users", requireRole(Role.SUPER_ADMIN), adminUserController.create);
router.post(
  "/users/:id/resend-credentials",
  requireRole(Role.SUPER_ADMIN),
  adminUserController.resendCredentials,
);
router.patch(
  "/users/:id",
  requireRole(Role.SUPER_ADMIN),
  adminUserController.update,
);
router.delete(
  "/users/:id",
  requireRole(Role.SUPER_ADMIN),
  adminUserController.remove,
);

// Students
router.get("/students", adminStudentController.list);
router.get("/students/:id", adminStudentController.getById);
router.post("/students", adminStudentController.create);
router.post(
  "/students/:id/resend-credentials",
  adminStudentController.resendCredentials,
);
router.put("/students/:id", adminStudentController.update);
router.delete("/students/:id", adminStudentController.remove);

// Teachers
router.get("/teachers", adminTeacherController.list);
router.get("/teachers/:id", adminTeacherController.getById);
router.post("/teachers", adminTeacherController.create);
router.post(
  "/teachers/:id/resend-credentials",
  adminTeacherController.resendCredentials,
);
router.put("/teachers/:id", adminTeacherController.update);
router.delete("/teachers/:id", adminTeacherController.remove);

// Schedule
router.get("/schedule", adminScheduleController.list);
router.get("/schedule/:id", adminScheduleController.getById);
router.post("/schedule", adminScheduleController.create);
router.put("/schedule/:id", adminScheduleController.update);
router.delete("/schedule/:id", adminScheduleController.remove);

// Monthly Schedule Builder
router.get(
  "/monthly-schedule/months",
  adminMonthlyScheduleController.listMonths,
);
router.get("/monthly-schedule", adminMonthlyScheduleController.list);
router.post("/monthly-schedule", adminMonthlyScheduleController.create);
router.put("/monthly-schedule/:id", adminMonthlyScheduleController.update);
router.delete("/monthly-schedule/:id", adminMonthlyScheduleController.remove);

// AI Automatic Schedule Generator
router.post(
  "/ai-schedule/generate",
  aiRateLimiter,
  adminAiScheduleController.generate,
);
router.post(
  "/ai-schedule/one-tap-generate",
  aiRateLimiter,
  adminAiScheduleController.oneTapGenerate,
);

// AI Helpers
router.post(
  "/ai-groups/arrange",
  aiRateLimiter,
  adminAiGroupsController.arrange,
);

// Rooms / TimeSlots
router.get("/rooms", adminRoomsController.list);
router.get("/rooms/:id", adminRoomsController.getById);
router.post("/rooms", adminRoomsController.create);
router.put("/rooms/:id", adminRoomsController.update);
router.delete("/rooms/:id", adminRoomsController.remove);
router.get("/time-slots", adminTimeSlotsController.list);
router.get("/holidays", adminHolidayController.list);
router.get("/departments", adminDepartmentController.list);

// Attendance/Grades (DB-first matrix editor)
router.get(
  "/attendance-grades/meta",
  requirePermission(["VIEW_ATTENDANCE", "VIEW_GRADES"]),
  adminAttendanceGradesController.getMeta,
);

router.get(
  "/attendance/table",
  requirePermission("VIEW_ATTENDANCE"),
  adminAttendanceGradesController.getAttendanceTable,
);
router.post(
  "/attendance/table",
  requirePermission("EDIT_ATTENDANCE"),
  adminAttendanceGradesController.saveAttendanceTable,
);

router.get(
  "/grades/table",
  requirePermission("VIEW_GRADES"),
  adminAttendanceGradesController.getGradesTable,
);
router.post(
  "/grades/table",
  requirePermission("EDIT_GRADES"),
  adminAttendanceGradesController.saveGradesTable,
);

// Attendance
router.get("/attendance", adminAttendanceController.list);
router.get("/attendance/by-date", adminAttendanceController.getByDate);
router.get("/attendance/:id", adminAttendanceController.getById);
router.post("/attendance", adminAttendanceController.create);
router.post("/attendance/bulk", adminAttendanceController.bulkMark);
router.post(
  "/attendance/by-date/bulk",
  adminAttendanceController.bulkMarkByDate,
);
router.put("/attendance/:id", adminAttendanceController.update);
router.delete("/attendance/:id", adminAttendanceController.remove);

// Subjects
router.get("/subjects", adminSubjectController.list);
router.get("/subjects/:id", adminSubjectController.getById);
router.post("/subjects", adminSubjectController.create);
router.put("/subjects/:id", adminSubjectController.update);
router.delete("/subjects/:id", adminSubjectController.remove);

// Groups
router.get("/groups", adminGroupController.list);
router.get("/groups/:id", adminGroupController.getById);
router.post("/groups", adminGroupController.create);
router.post("/groups/:id/students", adminGroupController.addStudents);
router.put("/groups/:id", adminGroupController.update);
router.delete("/groups/:id", adminGroupController.remove);

// Cohorts
router.get("/cohorts", adminCohortController.list);
router.get("/cohorts/:id", adminCohortController.getById);
router.post("/cohorts", adminCohortController.create);
router.put("/cohorts/:id", adminCohortController.update);
router.delete("/cohorts/:id", adminCohortController.remove);

// Parent Groups
router.get("/parent-groups", adminParentGroupController.list);
router.get("/parent-groups/:id", adminParentGroupController.getById);
router.post("/parent-groups", adminParentGroupController.create);
router.put("/parent-groups/:id", adminParentGroupController.update);
router.delete("/parent-groups/:id", adminParentGroupController.remove);

// Lessons
router.get("/lessons", adminLessonController.list);
router.get("/lessons/:id", adminLessonController.getById);
router.post("/lessons", adminLessonController.create);
router.put("/lessons/:id", adminLessonController.update);
router.delete("/lessons/:id", adminLessonController.remove);

const adminApiKeyController = new AdminApiKeyController(new ApiKeyService());
router.get(
  "/api-keys/scopes",
  requireRole(ADMIN_ROLES),
  adminApiKeyController.scopes,
);
router.get("/api-keys", requireRole(ADMIN_ROLES), adminApiKeyController.list);
router.post(
  "/api-keys",
  requireRole(ADMIN_ROLES),
  adminApiKeyController.create,
);
router.post(
  "/api-keys/:id/revoke",
  requireRole(ADMIN_ROLES),
  adminApiKeyController.revoke,
);

// Danger zone: bulk purge (keeps ADMIN / SUPER_ADMIN users)
router.post("/purge", requireRole(ADMIN_ROLES), adminPurgeController.purgeAll);

export default router;
