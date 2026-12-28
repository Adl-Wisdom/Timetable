import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { Role } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { created, fail, ok } from "../../utils/responses";

const ASSIGNABLE_ROLES: Role[] = [Role.ADMIN, Role.MANAGER, Role.TEACHER];
const PANEL_LIST_ROLES: Role[] = [
  Role.SUPER_ADMIN,
  Role.ADMIN,
  Role.MANAGER,
  Role.TEACHER,
  Role.STAFF,
];

function normalizeEmail(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

function isAssignableRole(value: unknown): value is Role {
  return (
    typeof value === "string" &&
    (ASSIGNABLE_ROLES as string[]).includes(value.trim().toUpperCase())
  );
}

function formatUser(u: {
  id: string;
  email: string;
  role: Role;
  lastLoginAt: Date | null;
  createdAt: Date;
  teacher?: { id: string; fullName: string; staffNo: string | null } | null;
}) {
  return {
    id: u.id,
    email: u.email,
    role: u.role,
    fullName: u.teacher?.fullName ?? null,
    staffNo: u.teacher?.staffNo ?? null,
    teacherId: u.teacher?.id ?? null,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
  };
}

export class AdminUserController {
  list = async (_req: Request, res: Response) => {
    try {
      const rows = await prisma.user.findMany({
        where: { role: { in: PANEL_LIST_ROLES } },
        orderBy: [{ createdAt: "desc" }],
        take: 500,
        select: {
          id: true,
          email: true,
          role: true,
          lastLoginAt: true,
          createdAt: true,
          teacher: { select: { id: true, fullName: true, staffNo: true } },
        },
      });

      const roleRank: Record<string, number> = {
        SUPER_ADMIN: 0,
        ADMIN: 1,
        MANAGER: 2,
        TEACHER: 3,
        STAFF: 4,
      };

      const sorted = rows
        .slice()
        .sort(
          (a, b) =>
            (roleRank[a.role] ?? 99) - (roleRank[b.role] ?? 99) ||
            b.createdAt.getTime() - a.createdAt.getTime(),
        );

      return ok(res, "Users fetched", sorted.map(formatUser));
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

      if (!email || !email.includes("@")) {
        return fail(res, 400, "A valid email address is required");
      }
      if (password.length < 6) {
        return fail(res, 400, "Password must be at least 6 characters");
      }
      if (!isAssignableRole(roleRaw)) {
        return fail(
          res,
          400,
          "Role must be one of: ADMIN, MANAGER, TEACHER",
        );
      }

      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        return fail(res, 409, "A user with this email already exists");
      }

      const passwordHash = bcrypt.hashSync(password, 10);

      let teacherId: string | undefined;
      if (roleRaw === Role.TEACHER && fullName) {
        // Check if an unlinked teacher with this email already exists
        const existingTeacher = await prisma.teacher.findFirst({
          where: { email, user: null },
          select: { id: true },
        });
        if (existingTeacher) {
          teacherId = existingTeacher.id;
        } else {
          const teacher = await prisma.teacher.create({
            data: { fullName, email },
            select: { id: true },
          });
          teacherId = teacher.id;
        }
      }

      const user = await prisma.user.create({
        data: {
          email,
          passwordHash,
          role: roleRaw as Role,
          ...(teacherId ? { teacherId } : {}),
        },
        select: {
          id: true,
          email: true,
          role: true,
          lastLoginAt: true,
          createdAt: true,
          teacher: { select: { id: true, fullName: true, staffNo: true } },
        },
      });

      return created(res, "User created", formatUser(user));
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
          teacher: { select: { id: true, fullName: true, staffNo: true } },
        },
      });

      return ok(res, "User updated", formatUser(updated));
    } catch (err) {
      console.error("[AdminUserController.update]", err);
      return fail(res, 500, "Failed to update user");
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
