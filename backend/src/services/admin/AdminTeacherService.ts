import type { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma";
import bcrypt from "bcryptjs";
import { generateTemporaryPassword } from "../../utils/password";
import { ResendEmailService } from "../email/ResendEmailService";
import { env } from "../../config/env";
import { formatDbTime } from "../../utils/time";
import { type TeacherAvailabilitySlot } from "../scheduling/teacherAvailability";

export type CreateTeacherInput = {
  fullName: string;
  email?: string;
  staffNo?: string | null;
  departmentId?: string | null;
  departmentIds?: string[];
  phone?: string | null;
  telegram?: string | null;
  note?: string | null;
  subjectIds: string[];
  availability?: TeacherAvailabilitySlot[];
};

export type UpdateTeacherInput = {
  fullName?: string;
  email?: string;
  staffNo?: string | null;
  departmentId?: string | null;
  departmentIds?: string[];
  phone?: string | null;
  telegram?: string | null;
  note?: string | null;
  subjectIds?: string[];
  availability?: TeacherAvailabilitySlot[];
};

const teacherInclude = {
  department: true,
  departments: {
    include: {
      department: { select: { id: true, name: true } },
    },
  },
  subjects: { select: { id: true, name: true } },
  availability: {
    select: {
      weekday: true,
      timeSlotId: true,
      timeSlot: {
        select: {
          id: true,
          slotNumber: true,
          startTime: true,
          endTime: true,
        },
      },
    },
    orderBy: [{ weekday: "asc" }, { timeSlot: { slotNumber: "asc" } }],
  },
  user: {
    select: { email: true, lastLoginAt: true, credentialsSentAt: true },
  },
} satisfies Prisma.TeacherInclude;

function uniqueIds(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  return Array.from(
    new Set(
      values
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  );
}

function resolveDepartmentIds(input: {
  departmentIds?: string[];
  departmentId?: string | null;
}): string[] {
  const fromList = uniqueIds(input.departmentIds);
  if (fromList.length) return fromList;
  if (typeof input.departmentId === "string" && input.departmentId.trim()) {
    return [input.departmentId.trim()];
  }
  return [];
}

function mapTeacher<T extends { departments?: Array<{ department: { id: string; name: string } }>; department?: { id: string; name: string } | null }>(
  teacher: T | null,
) {
  if (!teacher) return null;
  const departments = (teacher.departments ?? []).map((row) => row.department);
  const availability = ((teacher as any).availability ?? []).map((row: any) => ({
    weekday: row.weekday,
    timeSlotId: row.timeSlotId,
    slotNumber: row.timeSlot?.slotNumber ?? null,
    startTime: row.timeSlot?.startTime
      ? formatDbTime(row.timeSlot.startTime)
      : null,
    endTime: row.timeSlot?.endTime ? formatDbTime(row.timeSlot.endTime) : null,
  }));
  return {
    ...teacher,
    availability,
    departments:
      departments.length > 0
        ? departments
        : teacher.department
          ? [{ id: teacher.department.id, name: teacher.department.name }]
          : [],
  };
}

export class AdminTeacherService {
  async list(params?: { q?: string; take?: number; skip?: number }) {
    const where: Prisma.TeacherWhereInput = params?.q
      ? {
          OR: [
            { fullName: { contains: params.q } },
            { staffNo: { contains: params.q } },
          ],
        }
      : {};

    const rows = await prisma.teacher.findMany({
      where,
      include: teacherInclude,
      orderBy: { createdAt: "desc" },
      take: params?.take ?? 50,
      skip: params?.skip ?? 0,
    });
    return rows.map((row) => mapTeacher(row)!);
  }

  async getById(id: string) {
    const teacher = await prisma.teacher.findUnique({
      where: { id },
      include: teacherInclude,
    });
    return mapTeacher(teacher);
  }

  async create(input: CreateTeacherInput) {
    const hasEmail = typeof input.email === "string" && input.email.length > 0;

    if (!Array.isArray(input.subjectIds) || input.subjectIds.length === 0) {
      throw new Error("SUBJECT_REQUIRED");
    }

    const departmentIds = resolveDepartmentIds(input);
    if (!departmentIds.length) {
      throw new Error("DEPARTMENT_REQUIRED");
    }

    const availability = input.availability ?? [];
    if (!availability.length) {
      throw new Error("AVAILABILITY_REQUIRED");
    }
    const slotIds = Array.from(new Set(availability.map((row) => row.timeSlotId)));
    const slots = await prisma.timeSlot.findMany({
      where: { id: { in: slotIds } },
      select: { id: true },
    });
    if (slots.length !== slotIds.length) {
      throw new Error("AVAILABILITY_INVALID");
    }

    const teacher = await prisma.$transaction(async (tx) => {
      const createdTeacher = await tx.teacher.create({
        data: {
          fullName: input.fullName,
          staffNo: input.staffNo ?? null,
          departmentId: departmentIds[0],
          email: input.email ?? null,
          phone: input.phone ?? null,
          telegram: input.telegram ?? null,
          note: input.note ?? null,
          subjects: {
            connect: input.subjectIds.map((id) => ({ id })),
          },
          departments: {
            create: departmentIds.map((departmentId) => ({ departmentId })),
          },
          availability: {
            create: availability.map((row) => ({
              weekday: row.weekday,
              timeSlotId: row.timeSlotId,
            })),
          },
        },
        include: {
          department: true,
          subjects: { select: { id: true, name: true } },
        },
      });

      if (!hasEmail) {
        return createdTeacher;
      }

      const existing = await tx.user.findUnique({
        where: { email: input.email! },
        select: { id: true },
      });
      if (existing) {
        throw new Error("EMAIL_ALREADY_EXISTS");
      }

      const password = generateTemporaryPassword();
      const passwordHash = bcrypt.hashSync(password, 10);

      await tx.user.create({
        data: {
          email: input.email!,
          passwordHash,
          role: "TEACHER",
          teacherId: createdTeacher.id,
        },
        select: { id: true },
      });

      return createdTeacher;
    });

    if (hasEmail) {
      if (!env.resendApiKey) {
        throw new Error("RESEND_API_KEY is not configured");
      }

      const password = generateTemporaryPassword();
      const passwordHash = bcrypt.hashSync(password, 10);

      await prisma.user.update({
        where: { email: input.email! },
        data: { passwordHash },
      });

      try {
        const mailer = new ResendEmailService();
        await mailer.sendLoginCredentials({
          to: input.email!,
          fullName: input.fullName,
          password,
        });
      } catch (error: any) {
        const emailError =
          typeof error?.message === "string"
            ? error.message
            : "Failed to send credentials email";
        throw new Error(`RESEND_${emailError}`);
      }

      await prisma.user.update({
        where: { email: input.email! },
        data: { credentialsSentAt: new Date() },
      });
    }

    return this.getById(teacher.id);
  }

  async update(id: string, input: UpdateTeacherInput) {
    const departmentIds =
      input.departmentIds !== undefined || input.departmentId !== undefined
        ? resolveDepartmentIds(input)
        : null;
    if (departmentIds && !departmentIds.length) {
      throw new Error("DEPARTMENT_REQUIRED");
    }
    if (input.subjectIds !== undefined && input.subjectIds.length === 0) {
      throw new Error("SUBJECT_REQUIRED");
    }

    if (input.availability !== undefined) {
      const slotIds = Array.from(
        new Set(input.availability.map((row) => row.timeSlotId)),
      );
      const slots = await prisma.timeSlot.findMany({
        where: { id: { in: slotIds } },
        select: { id: true },
      });
      if (slotIds.length && slots.length !== slotIds.length) {
        throw new Error("AVAILABILITY_INVALID");
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      if (input.availability !== undefined) {
        await tx.teacherAvailability.deleteMany({ where: { teacherId: id } });
        if (input.availability.length) {
          await tx.teacherAvailability.createMany({
            data: input.availability.map((row) => ({
              teacherId: id,
              weekday: row.weekday,
              timeSlotId: row.timeSlotId,
            })),
          });
        }
      }

      if (departmentIds) {
        await tx.teacherDepartment.deleteMany({ where: { teacherId: id } });
        await tx.teacherDepartment.createMany({
          data: departmentIds.map((departmentId) => ({
            teacherId: id,
            departmentId,
          })),
        });
      }

      const updatedTeacher = await tx.teacher.update({
        where: { id },
        data: {
          ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
          ...(input.staffNo !== undefined ? { staffNo: input.staffNo } : {}),
          ...(departmentIds
            ? { departmentId: departmentIds[0] }
            : input.departmentId !== undefined
              ? { departmentId: input.departmentId }
              : {}),
          ...(input.email !== undefined ? { email: input.email } : {}),
          ...(input.phone !== undefined ? { phone: input.phone } : {}),
          ...(input.telegram !== undefined ? { telegram: input.telegram } : {}),
          ...(input.note !== undefined ? { note: input.note } : {}),
          ...(input.subjectIds !== undefined
            ? {
                subjects: {
                  set: input.subjectIds.map((subjectId) => ({ id: subjectId })),
                },
              }
            : {}),
        },
        include: {
          department: true,
          subjects: { select: { id: true, name: true } },
          user: { select: { id: true, email: true } },
        },
      });

      if (!input.email) {
        return {
          teacher: updatedTeacher,
          credentialsToEmail: null as null | { to: string; password: string },
        };
      }

      if (updatedTeacher.user && updatedTeacher.user.email === input.email) {
        return {
          teacher: updatedTeacher,
          credentialsToEmail: null as null | { to: string; password: string },
        };
      }

      const existingEmail = await tx.user.findUnique({
        where: { email: input.email },
        select: { id: true },
      });
      if (existingEmail) {
        throw new Error("EMAIL_ALREADY_EXISTS");
      }

      const password = generateTemporaryPassword();
      const passwordHash = bcrypt.hashSync(password, 10);

      if (updatedTeacher.user) {
        await tx.user.update({
          where: { id: updatedTeacher.user.id },
          data: { email: input.email, passwordHash },
          select: { id: true },
        });

        return {
          teacher: {
            ...updatedTeacher,
            user: { email: input.email },
          },
          credentialsToEmail: { to: input.email, password },
        };
      }

      await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          role: "TEACHER",
          teacherId: updatedTeacher.id,
        },
        select: { id: true },
      });

      return {
        teacher: {
          ...updatedTeacher,
          user: { email: input.email },
        },
        credentialsToEmail: { to: input.email, password },
      };
    });

    if (result.credentialsToEmail) {
      if (!env.resendApiKey) {
        throw new Error("RESEND_API_KEY is not configured");
      }
      const mailer = new ResendEmailService();
      await mailer.sendLoginCredentials({
        to: result.credentialsToEmail.to,
        fullName: result.teacher.fullName,
        password: result.credentialsToEmail.password,
      });

      await prisma.user.update({
        where: { email: result.credentialsToEmail.to },
        data: { credentialsSentAt: new Date() },
      });
    }

    return this.getById(id);
  }

  async resendCredentials(id: string) {
    if (!env.resendApiKey) {
      throw new Error("RESEND_API_KEY is not configured");
    }

    const teacher = await prisma.teacher.findUnique({
      where: { id },
      include: { user: { select: { id: true, email: true } } },
    });

    if (!teacher) {
      throw new Error("TEACHER_NOT_FOUND");
    }
    if (!teacher.user?.email) {
      throw new Error("TEACHER_EMAIL_NOT_SET");
    }

    const password = generateTemporaryPassword();
    const passwordHash = bcrypt.hashSync(password, 10);

    await prisma.user.update({
      where: { id: teacher.user.id },
      data: { passwordHash },
    });

    try {
      const mailer = new ResendEmailService();
      await mailer.sendLoginCredentials({
        to: teacher.user.email,
        fullName: teacher.fullName,
        password,
      });
    } catch (error: any) {
      const emailError =
        typeof error?.message === "string"
          ? error.message
          : "Failed to send credentials email";
      throw new Error(`RESEND_${emailError}`);
    }

    await prisma.user.update({
      where: { id: teacher.user.id },
      data: { credentialsSentAt: new Date() },
    });

    return { email: teacher.user.email };
  }

  async remove(id: string) {
    await prisma.$transaction(async (tx) => {
      // Remove dependent rows first to avoid FK constraint errors
      const lessons = await tx.lesson.findMany({
        where: { teacherId: id },
        select: { id: true },
      });

      const lessonIds = lessons.map((l) => l.id);
      if (lessonIds.length > 0) {
        await tx.attendance.deleteMany({
          where: { lessonId: { in: lessonIds } },
        });
        await tx.lesson.deleteMany({ where: { id: { in: lessonIds } } });
      }

      await tx.scheduleEntry.deleteMany({ where: { teacherId: id } });

      const teacher = await tx.teacher.findUnique({
        where: { id },
        include: { user: { select: { id: true } } },
      });

      if (teacher?.user?.id) {
        await tx.user.delete({ where: { id: teacher.user.id } });
      }

      await tx.teacher.delete({ where: { id } });
    });
    return true;
  }
}
