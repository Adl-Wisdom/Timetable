import type { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma";

export type CreateSubjectInput = {
  name: string;
  code?: string | null;
  cohortId?: string | null;
  parentGroupId?: string | null;
  weeklyLessons?: number;
  totalLessons?: number;
  teacherIds?: string[];
};

export type UpdateSubjectInput = {
  name?: string;
  code?: string | null;
  cohortId?: string | null;
  parentGroupId?: string | null;
  weeklyLessons?: number;
  totalLessons?: number;
  teacherIds?: string[];
};

const subjectInclude = {
  cohort: true,
  parentGroup: true,
  teachers: {
    select: {
      id: true,
      fullName: true,
    },
    orderBy: { fullName: "asc" as const },
  },
  _count: {
    select: {
      teachers: true,
      lessons: true,
    },
  },
};

export class AdminSubjectService {
  async list(params?: { q?: string; take?: number; skip?: number }) {
    const where: Prisma.SubjectWhereInput = params?.q
      ? {
          OR: [
            { name: { contains: params.q } },
            { code: { contains: params.q } },
          ],
        }
      : {};

    return prisma.subject.findMany({
      where,
      orderBy: { name: "asc" },
      take: params?.take ?? 100,
      skip: params?.skip ?? 0,
      include: subjectInclude,
    });
  }

  async getById(id: string) {
    return prisma.subject.findUnique({
      where: { id },
      include: subjectInclude,
    });
  }

  private async assertTeachersExist(teacherIds: string[]) {
    if (!teacherIds.length) return;
    const count = await prisma.teacher.count({
      where: { id: { in: teacherIds } },
    });
    if (count !== teacherIds.length) {
      const error = new Error("One or more teachers were not found");
      (error as any).status = 400;
      throw error;
    }
  }

  async create(input: CreateSubjectInput) {
    const teacherIds = Array.from(new Set(input.teacherIds ?? []));
    await this.assertTeachersExist(teacherIds);

    return prisma.subject.create({
      data: {
        name: input.name,
        code: input.code ?? null,
        cohortId: input.cohortId ?? null,
        parentGroupId: input.parentGroupId ?? null,
        weeklyLessons: input.weeklyLessons ?? 0,
        totalLessons: input.totalLessons ?? 0,
        ...(teacherIds.length
          ? { teachers: { connect: teacherIds.map((id) => ({ id })) } }
          : {}),
      },
      include: subjectInclude,
    });
  }

  async update(id: string, input: UpdateSubjectInput) {
    if (input.teacherIds) {
      await this.assertTeachersExist(input.teacherIds);
    }

    return prisma.subject.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.code !== undefined ? { code: input.code } : {}),
        ...(input.cohortId !== undefined ? { cohortId: input.cohortId } : {}),
        ...(input.parentGroupId !== undefined
          ? { parentGroupId: input.parentGroupId }
          : {}),
        ...(input.weeklyLessons !== undefined
          ? { weeklyLessons: input.weeklyLessons }
          : {}),
        ...(input.totalLessons !== undefined
          ? { totalLessons: input.totalLessons }
          : {}),
        ...(input.teacherIds
          ? { teachers: { set: input.teacherIds.map((teacherId) => ({ id: teacherId })) } }
          : {}),
      },
      include: subjectInclude,
    });
  }

  async remove(id: string) {
    await prisma.$transaction(async (tx) => {
      // Remove attendance records for lessons of this subject
      await tx.attendance.deleteMany({
        where: {
          lesson: {
            subjectId: id,
          },
        },
      });

      // Remove lessons tied to this subject
      await tx.lesson.deleteMany({
        where: {
          subjectId: id,
        },
      });

      // Remove schedule entries tied to this subject
      await tx.scheduleEntry.deleteMany({
        where: {
          subjectId: id,
        },
      });

      // Unlink from teachers (many-to-many)
      await tx.subject.update({
        where: { id },
        data: {
          teachers: { set: [] },
        },
        select: { id: true },
      });

      await tx.subject.delete({ where: { id } });
    });

    return true;
  }
}
