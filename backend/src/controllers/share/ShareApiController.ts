import type { Request, Response } from "express";
import { prisma } from "../../config/prisma";
import { fail, ok } from "../../utils/responses";
import { formatDbTime } from "../../utils/time";

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function toISODateOnlyUTC(date: Date) {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(
    date.getUTCDate(),
  )}`;
}

function parseDateOnly(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  return new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
}

export class ShareApiController {
  me = async (req: Request, res: Response) => {
    return ok(res, "API key accepted", {
      name: req.apiKey?.name,
      scopes: req.apiKey?.scopes ?? [],
      readOnly: true,
    });
  };

  schedule = async (req: Request, res: Response) => {
    try {
      const year = Number(req.query.year);
      const month = Number(req.query.month);
      if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
        return fail(res, 400, "year and month are required");
      }

      const groupId =
        typeof req.query.groupId === "string" ? req.query.groupId : undefined;

      const rows = await prisma.schedule.findMany({
        where: {
          calendarDay: { year, month },
          ...(groupId ? { groupId } : {}),
        },
        include: {
          calendarDay: true,
          timeSlot: true,
          group: { select: { id: true, name: true } },
          teacher: { select: { id: true, fullName: true } },
          subject: { select: { id: true, name: true, code: true } },
          room: { select: { id: true, name: true } },
        },
        orderBy: [
          { calendarDay: { date: "asc" } },
          { timeSlot: { slotNumber: "asc" } },
          { group: { name: "asc" } },
        ],
        take: 20000,
      });

      return ok(
        res,
        "Schedule fetched",
        rows.map((row) => ({
          id: row.id,
          date: toISODateOnlyUTC(row.calendarDay.date),
          weekday: row.calendarDay.weekday,
          timeSlot: {
            id: row.timeSlot.id,
            slotNumber: row.timeSlot.slotNumber,
            startTime: formatDbTime(row.timeSlot.startTime),
            endTime: formatDbTime(row.timeSlot.endTime),
          },
          group: row.group,
          teacher: row.teacher,
          subject: row.subject,
          room: row.room,
        })),
      );
    } catch (err) {
      console.error("[ShareApiController.schedule]", err);
      return fail(res, 500, "Failed to fetch schedule");
    }
  };

  students = async (_req: Request, res: Response) => {
    try {
      const rows = await prisma.student.findMany({
        orderBy: { fullName: "asc" },
        take: 5000,
        select: {
          id: true,
          fullName: true,
          studentNumber: true,
          status: true,
          studentGroups: {
            where: { leftAt: null },
            select: { group: { select: { id: true, name: true } } },
          },
        },
      });

      return ok(
        res,
        "Students fetched",
        rows.map((row) => ({
          id: row.id,
          fullName: row.fullName,
          studentNumber: row.studentNumber,
          status: row.status,
          groups: row.studentGroups.map((item) => item.group),
        })),
      );
    } catch (err) {
      console.error("[ShareApiController.students]", err);
      return fail(res, 500, "Failed to fetch students");
    }
  };

  teachers = async (_req: Request, res: Response) => {
    try {
      const rows = await prisma.teacher.findMany({
        orderBy: { fullName: "asc" },
        take: 2000,
        select: {
          id: true,
          fullName: true,
          staffNo: true,
          departments: {
            select: { department: { select: { id: true, name: true } } },
          },
          subjects: { select: { id: true, name: true } },
        },
      });

      return ok(
        res,
        "Teachers fetched",
        rows.map((row) => ({
          id: row.id,
          fullName: row.fullName,
          staffNo: row.staffNo,
          departments: row.departments.map((item) => item.department),
          subjects: row.subjects,
        })),
      );
    } catch (err) {
      console.error("[ShareApiController.teachers]", err);
      return fail(res, 500, "Failed to fetch teachers");
    }
  };

  groups = async (_req: Request, res: Response) => {
    try {
      const rows = await prisma.group.findMany({
        orderBy: { name: "asc" },
        take: 2000,
        select: {
          id: true,
          name: true,
          cohort: { select: { id: true, code: true, year: true } },
          parentGroup: { select: { id: true, name: true } },
        },
      });
      return ok(res, "Groups fetched", rows);
    } catch (err) {
      console.error("[ShareApiController.groups]", err);
      return fail(res, 500, "Failed to fetch groups");
    }
  };

  subjects = async (_req: Request, res: Response) => {
    try {
      const rows = await prisma.subject.findMany({
        orderBy: { name: "asc" },
        take: 2000,
        select: {
          id: true,
          name: true,
          code: true,
          weeklyLessons: true,
          totalLessons: true,
          cohort: { select: { id: true, code: true } },
          parentGroup: { select: { id: true, name: true } },
        },
      });
      return ok(res, "Subjects fetched", rows);
    } catch (err) {
      console.error("[ShareApiController.subjects]", err);
      return fail(res, 500, "Failed to fetch subjects");
    }
  };

  attendance = async (req: Request, res: Response) => {
    try {
      const from = parseDateOnly(req.query.from);
      const to = parseDateOnly(req.query.to);
      if (!from || !to) {
        return fail(res, 400, "from and to dates are required (YYYY-MM-DD)");
      }
      const toExclusive = new Date(to.getTime() + 24 * 60 * 60 * 1000);
      if (toExclusive <= from) {
        return fail(res, 400, "to must be on or after from");
      }
      if (toExclusive.getTime() - from.getTime() > 32 * 24 * 60 * 60 * 1000) {
        return fail(res, 400, "Date range cannot exceed 31 days");
      }

      const rows = await prisma.attendance.findMany({
        where: {
          lesson: {
            startsAt: { gte: from, lt: toExclusive },
          },
        },
        take: 10000,
        orderBy: { notedAt: "asc" },
        select: {
          id: true,
          status: true,
          notedAt: true,
          student: { select: { id: true, fullName: true, studentNumber: true } },
          lesson: {
            select: {
              id: true,
              startsAt: true,
              group: { select: { id: true, name: true } },
              subject: { select: { id: true, name: true } },
              teacher: { select: { id: true, fullName: true } },
            },
          },
        },
      });

      return ok(res, "Attendance fetched", rows);
    } catch (err) {
      console.error("[ShareApiController.attendance]", err);
      return fail(res, 500, "Failed to fetch attendance");
    }
  };

  grades = async (req: Request, res: Response) => {
    try {
      const groupId =
        typeof req.query.groupId === "string" ? req.query.groupId : undefined;
      const rows = await prisma.gradeRecord.findMany({
        where: groupId ? { gradeBook: { groupId } } : undefined,
        take: 10000,
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          assignmentIndex: true,
          rawValue: true,
          score: true,
          student: { select: { id: true, fullName: true, studentNumber: true } },
          gradeBook: {
            select: {
              id: true,
              group: { select: { id: true, name: true } },
              subject: { select: { id: true, name: true } },
            },
          },
        },
      });
      return ok(res, "Grades fetched", rows);
    } catch (err) {
      console.error("[ShareApiController.grades]", err);
      return fail(res, 500, "Failed to fetch grades");
    }
  };
}
