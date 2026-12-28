import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { Role } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { env } from "../../config/env";
import { created, fail, ok } from "../../utils/responses";
import { generateTemporaryPassword } from "../../utils/password";
import { ResendEmailService } from "../../services/email/ResendEmailService";

const ASSIGNABLE_ROLES: Role[] = [Role.ADMIN, Role.MANAGER, Role.TEACHER];
const ADMIN_TAB_ROLES: Role[] = [Role.SUPER_ADMIN, Role.ADMIN, Role.MANAGER];

function normalizeEmail(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

function isAssignableRole(value: unknown): value is Role {
  return (
    typeof value === "string" &&
    (ASSIGNABLE_ROLES as string[]).includes(value.trim().toUpperCase())
  );
}

function formatAdminUser(u: {
  id: string;
  email: string;
  role: Role;
  lastLoginAt: Date | null;
  createdAt: Date;
}) {
  return {
    id: u.id,
    email: u.email,
    role: u.role,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
  };
}

export class AdminUserController {
  list = async (_req: Request, res: Response) => {
    try {
      const [adminRows, teacherRows] = await Promise.all([
        prisma.user.findMany({
          where: { role: { in: ADMIN_TAB_ROLES } },
          orderBy: [{ createdAt: "desc" }],
          take: 500,
          select: {
            id: true,
            email: true,
            role: true,
            lastLoginAt: true,
            createdAt: true,
          },
        }),
        prisma.teacher.findMany({
          orderBy: [{ createdAt: "desc" }],
          take: 1000,
          select: {
            id: true,
            fullName: true,
            staffNo: true,
            email: true,
            phone: true,
            createdAt: true,
            department: { select: { id: true, name: true } },
            departments: {
              select: { department: { select: { id: true, name: true } } },
            },
            subjects: { select: { id: true, name: true } },
            user: {
              select: {
                id: true,
                email: true,
                role: true,
                lastLoginAt: true,
                credentialsSentAt: true,
                createdAt: true,
              },
            },
          },
        }),
      ]);

      const roleRank: Record<string, number> = {
        SUPER_ADMIN: 0,
        ADMIN: 1,
        MANAGER: 2,
      };

      const admins = adminRows
        .slice()
        .sort(
          (a, b) =>
            (roleRank[a.role] ?? 99) - (roleRank[b.role] ?? 99) ||
            b.createdAt.getTime() - a.createdAt.getTime(),
        )
        .map(formatAdminUser);

      const teachers = teacherRows.map((t) => {
        const deptList = t.departments.map((d) => d.department);
        const departments = deptList.length
          ? deptList
          : t.department
            ? [t.department]
            : [];
        return {
          id: t.id,
          fullName: t.fullName,
          staffNo: t.staffNo,
          email: t.user?.email ?? t.email ?? null,
          phone: t.phone,
          departments,
          subjects: t.subjects,
          createdAt: t.createdAt,
          userId: t.user?.id ?? null,
          role: t.user?.role ?? Role.TEACHER,
          hasLogin: Boolean(t.user?.id),
          lastLoginAt: t.user?.lastLoginAt ?? null,
          credentialsSentAt: t.user?.credentialsSentAt ?? null,
        };
      });

      return ok(res, "Users fetched", { admins, teachers });
    } catch (err) {
      console.error("[AdminUserController.list]", err);
      return fail(res, 500, "Failed to fetch users");
    }
  };

  create = async (req: Request, res: Response) => {
    try {
      const email = normalizeEmail(req.body?.email);
      const password =
        typeof req.body?.password === "string" ? req.body.password.trim() : "";
      const roleRaw =
        typeof req.body?.role === "string"
          ? req.body.role.trim().toUpperCase()
          : "";
      const fullName =
        typeof req.body?.fullName === "string"
          ? req.body.fullName.trim()
          : "";
      const staffNo =
        typeof req.body?.staffNo === "string" && req.body.staffNo.trim()
          ? req.body.staffNo.trim()
          : null;
      const phone =
        typeof req.body?.phone === "string" && req.body.phone.trim()
          ? req.body.phone.trim()
          : null;
      const telegram =
        typeof req.body?.telegram === "string" && req.body.telegram.trim()
          ? req.body.telegram.trim()
          : null;
      const note =
        typeof req.body?.note === "string" && req.body.note.trim()
          ? req.body.note.trim()
          : null;
      const departmentIds: string[] = Array.isArray(req.body?.departmentIds)
        ? Array.from(
            new Set(
              req.body.departmentIds
                .filter((v: unknown): v is string => typeof v === "string")
                .map((v: string) => v.trim())
                .filter(Boolean),
            ),
          )
        : typeof req.body?.departmentId === "string" &&
            req.body.departmentId.trim()
          ? [req.body.departmentId.trim()]
          : [];
      const subjectIds: string[] = Array.isArray(req.body?.subjectIds)
        ? Array.from(
            new Set(
              req.body.subjectIds
                .filter((v: unknown): v is string => typeof v === "string")
                .map((v: string) => v.trim())
                .filter(Boolean),
            ),
          )
        : [];
      const availability: Array<{ weekday: any; timeSlotId: string }> =
        Array.isArray(req.body?.availability)
          ? req.body.availability
              .filter(
                (slot: any) =>
                  slot &&
                  typeof slot.weekday === "string" &&
                  typeof slot.timeSlotId === "string" &&
                  slot.timeSlotId.trim(),
              )
              .map((slot: any) => ({
                weekday: slot.weekday.trim().toUpperCase(),
                timeSlotId: slot.timeSlotId.trim(),
              }))
          : [];

      if (!email || !email.includes("@")) {
        return fail(res, 400, "A valid email address is required");
      }
      if (!isAssignableRole(roleRaw)) {
        return fail(
          res,
          400,
          "Role must be one of: ADMIN, MANAGER, TEACHER",
        );
      }
      if (roleRaw === Role.TEACHER && !fullName) {
        return fail(res, 400, "Full name is required when creating a teacher");
      }

      // For teachers, password is optional: auto-generate a temporary password if omitted
      const effectivePassword =
        roleRaw === Role.TEACHER && !password
          ? generateTemporaryPassword(12)
          : password;

      if (effectivePassword.length < 6) {
        return fail(res, 400, "Password must be at least 6 characters");
      }

      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        return fail(res, 409, "A user with this email already exists");
      }

      if (roleRaw === Role.TEACHER && staffNo) {
        const dupStaff = await prisma.teacher.findUnique({
          where: { staffNo },
          select: { id: true },
        });
        if (dupStaff) {
          return fail(res, 409, "A teacher with this staff number already exists");
        }
      }

      const passwordHash = bcrypt.hashSync(effectivePassword, 10);
      const mustChangePassword = roleRaw === Role.TEACHER;

      const user = await prisma.$transaction(async (tx) => {
        let teacherId: string | undefined;

        if (roleRaw === Role.TEACHER) {
          const primaryDeptId = departmentIds[0] ?? null;
          const existingTeacher = await tx.teacher.findFirst({
            where: { email, user: null },
            select: { id: true },
          });
          if (existingTeacher) {
            await tx.teacher.update({
              where: { id: existingTeacher.id },
              data: {
                fullName,
                ...(staffNo ? { staffNo } : {}),
                ...(primaryDeptId ? { departmentId: primaryDeptId } : {}),
                ...(phone ? { phone } : {}),
                ...(telegram ? { telegram } : {}),
                ...(note ? { note } : {}),
                ...(subjectIds.length
                  ? { subjects: { set: subjectIds.map((id) => ({ id })) } }
                  : {}),
              },
            });
            teacherId = existingTeacher.id;
          } else {
            const teacher = await tx.teacher.create({
              data: {
                fullName,
                email,
                staffNo,
                departmentId: primaryDeptId,
                phone,
                telegram,
                note,
                ...(subjectIds.length
                  ? { subjects: { connect: subjectIds.map((id) => ({ id })) } }
                  : {}),
              },
              select: { id: true },
            });
            teacherId = teacher.id;
          }

          if (departmentIds.length) {
            await tx.teacherDepartment.deleteMany({ where: { teacherId } });
            await tx.teacherDepartment.createMany({
              data: departmentIds.map((departmentId) => ({
                teacherId: teacherId!,
                departmentId,
              })),
              skipDuplicates: true,
            });
          }

          if (availability.length) {
            await tx.teacherAvailability.deleteMany({ where: { teacherId } });
            await tx.teacherAvailability.createMany({
              data: availability.map((slot) => ({
                teacherId: teacherId!,
                weekday: slot.weekday,
                timeSlotId: slot.timeSlotId,
              })),
              skipDuplicates: true,
            });
          }
        }

        return tx.user.create({
          data: {
            email,
            passwordHash,
            role: roleRaw as Role,
            mustChangePassword,
            ...(teacherId ? { teacherId } : {}),
          },
          select: {
            id: true,
            email: true,
            role: true,
            mustChangePassword: true,
            teacherId: true,
            lastLoginAt: true,
            createdAt: true,
            teacher: { select: { id: true, fullName: true, staffNo: true } },
          },
        });
      });

      let emailSent = false;
      let emailError: string | null = null;

      if (roleRaw === Role.TEACHER) {
        if (!env.resendApiKey) {
          emailError = "RESEND_API_KEY is not configured";
        } else {
          try {
            const mailer = new ResendEmailService();
            await mailer.sendLoginCredentials({
              to: user.email,
              fullName: user.teacher?.fullName ?? fullName,
              password: effectivePassword,
            });
            emailSent = true;
            await prisma.user.update({
              where: { id: user.id },
              data: { credentialsSentAt: new Date() },
            });
          } catch (mailErr: any) {
            console.error("[AdminUserController.create] Resend failed:", mailErr);
            emailError =
              typeof mailErr?.message === "string"
                ? mailErr.message
                : "Failed to send email";
          }
        }
      }

      return created(res, "User created", {
        id: user.id,
        email: user.email,
        role: user.role,
        mustChangePassword: user.mustChangePassword,
        teacherId: user.teacherId,
        fullName: user.teacher?.fullName ?? null,
        staffNo: user.teacher?.staffNo ?? null,
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt,
        ...(roleRaw === Role.TEACHER
          ? {
              emailSent,
              emailError,
              temporaryPassword: effectivePassword,
            }
          : {}),
      });
    } catch (err) {
      console.error("[AdminUserController.create]", err);
      return fail(res, 500, "Failed to create user");
    }
  };

  update = async (req: Request, res: Response) => {
    try {
      const id = req.params.id;
      const existing = await prisma.user.findUnique({
        where: { id },
        select: { id: true, role: true },
      });
      if (!existing) {
        return fail(res, 404, "User not found");
      }
      if (existing.role === Role.SUPER_ADMIN || existing.id === req.user?.id) {
        return fail(
          res,
          403,
          "Super Admin account cannot be modified here",
        );
      }

      const data: { role?: Role; passwordHash?: string } = {};

      if (req.body?.role !== undefined) {
        const roleRaw =
          typeof req.body.role === "string"
            ? req.body.role.trim().toUpperCase()
            : "";
        if (!isAssignableRole(roleRaw)) {
          return fail(
            res,
            400,
            "Role must be one of: ADMIN, MANAGER, TEACHER",
          );
        }
        data.role = roleRaw as Role;
      }

      if (typeof req.body?.password === "string" && req.body.password.trim()) {
        const pwd = req.body.password.trim();
        if (pwd.length < 6) {
          return fail(res, 400, "Password must be at least 6 characters");
        }
        data.passwordHash = bcrypt.hashSync(pwd, 10);
      }

      if (!Object.keys(data).length) {
        return fail(res, 400, "No valid fields provided to update");
      }

      const updated = await prisma.user.update({
        where: { id },
        data,
        select: {
          id: true,
          email: true,
          role: true,
          lastLoginAt: true,
          createdAt: true,
        },
      });

      return ok(res, "User updated", formatAdminUser(updated));
    } catch (err) {
      console.error("[AdminUserController.update]", err);
      return fail(res, 500, "Failed to update user");
    }
  };

  resendCredentials = async (req: Request, res: Response) => {
    try {
      const id = req.params.id;
      const existing = await prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          email: true,
          role: true,
          teacher: { select: { fullName: true } },
        },
      });
      if (!existing) {
        return fail(res, 404, "User not found");
      }
      if (existing.role === Role.SUPER_ADMIN) {
        return fail(
          res,
          403,
          "Cannot reset Super Admin credentials via this endpoint",
        );
      }

      const temporaryPassword = generateTemporaryPassword(12);
      await prisma.user.update({
        where: { id: existing.id },
        data: {
          passwordHash: bcrypt.hashSync(temporaryPassword, 10),
          mustChangePassword: true,
        },
      });

      let emailSent = false;
      let emailError: string | null = null;

      if (!env.resendApiKey) {
        emailError = "RESEND_API_KEY is not configured";
      } else {
        try {
          const mailer = new ResendEmailService();
          await mailer.sendLoginCredentials({
            to: existing.email,
            fullName: existing.teacher?.fullName ?? null,
            password: temporaryPassword,
          });
          emailSent = true;
          await prisma.user.update({
            where: { id: existing.id },
            data: { credentialsSentAt: new Date() },
          });
        } catch (mailErr: any) {
          console.error(
            "[AdminUserController.resendCredentials] Resend failed:",
            mailErr,
          );
          emailError =
            typeof mailErr?.message === "string"
              ? mailErr.message
              : "Failed to send email";
        }
      }

      return ok(res, emailSent ? "Credentials sent" : "Temporary password generated", {
        id: existing.id,
        email: existing.email,
        emailSent,
        emailError,
        temporaryPassword,
      });
    } catch (err) {
      console.error("[AdminUserController.resendCredentials]", err);
      return fail(res, 500, "Failed to resend credentials");
    }
  };

  remove = async (req: Request, res: Response) => {
    try {
      const id = req.params.id;
      const existing = await prisma.user.findUnique({
        where: { id },
        select: { id: true, role: true },
      });
      if (!existing) {
        return fail(res, 404, "User not found");
      }
      if (existing.role === Role.SUPER_ADMIN || existing.id === req.user?.id) {
        return fail(res, 403, "Super Admin account cannot be deleted");
      }

      await prisma.user.delete({ where: { id } });
      return ok(res, "User deleted", { id });
    } catch (err) {
      console.error("[AdminUserController.remove]", err);
      return fail(res, 500, "Failed to delete user");
    }
  };
}
