import type { Request, Response } from "express";
import { AdminSubjectService } from "../../services/admin/AdminSubjectService";
import { created, fail, ok } from "../../utils/responses";

function parseOptionalCount(
  value: unknown,
  field: string,
  max: number,
): { value?: number; error?: string } {
  if (value === undefined || value === null || value === "") {
    return {};
  }
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > max) {
    return { error: `${field} must be an integer between 0 and ${max}` };
  }
  return { value: parsed };
}

function parseTeacherIds(
  value: unknown,
): { value?: string[]; error?: string } {
  if (value === undefined) return {};
  if (!Array.isArray(value) || value.some((id) => typeof id !== "string" || !id)) {
    return { error: "teacherIds must be an array of teacher ids" };
  }
  return { value: Array.from(new Set(value)) };
}

export class AdminSubjectController {
  constructor(private readonly subjectService: AdminSubjectService) {}

  list = async (req: Request, res: Response) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q : undefined;
      const take =
        typeof req.query.take === "string" ? Number(req.query.take) : undefined;
      const skip =
        typeof req.query.skip === "string" ? Number(req.query.skip) : undefined;

      const subjects = await this.subjectService.list({ q, take, skip });
      return ok(res, "Subjects fetched", subjects);
    } catch (err) {
      console.error("[AdminSubjectController.list] Failed to fetch subjects", {
        query: req.query,
        user: (req as any).user,
        error: err,
      });
      return fail(res, 500, "Failed to fetch subjects");
    }
  };

  getById = async (req: Request, res: Response) => {
    try {
      const subject = await this.subjectService.getById(req.params.id);
      if (!subject) {
        return fail(res, 404, "Subject not found");
      }
      return ok(res, "Subject fetched", subject);
    } catch (err) {
      console.error(
        "[AdminSubjectController.getById] Failed to fetch subject",
        {
          params: req.params,
          user: (req as any).user,
          error: err,
        },
      );
      return fail(res, 500, "Failed to fetch subject");
    }
  };

  create = async (req: Request, res: Response) => {
    try {
      const { name, code, cohortId, parentGroupId, weeklyLessons, totalLessons, teacherIds } =
        req.body ?? {};
      if (!name || typeof name !== "string") {
        return fail(res, 400, "name is required");
      }

      const parsedWeekly = parseOptionalCount(weeklyLessons, "weeklyLessons", 200);
      const parsedTotal = parseOptionalCount(totalLessons, "totalLessons", 5000);
      const parsedTeachers = parseTeacherIds(teacherIds);
      if (parsedWeekly.error) return fail(res, 400, parsedWeekly.error);
      if (parsedTotal.error) return fail(res, 400, parsedTotal.error);
      if (parsedTeachers.error) return fail(res, 400, parsedTeachers.error);

      const subject = await this.subjectService.create({
        name,
        code:
          typeof code === "string" ? (code.trim() || null) : (code ?? null),
        cohortId: typeof cohortId === "string" ? cohortId : (cohortId ?? null),
        parentGroupId:
          typeof parentGroupId === "string"
            ? parentGroupId
            : (parentGroupId ?? null),
        weeklyLessons: parsedWeekly.value,
        totalLessons: parsedTotal.value,
        teacherIds: parsedTeachers.value,
      });

      return created(res, "Subject created", subject);
    } catch (err: any) {
      console.error(
        "[AdminSubjectController.create] Failed to create subject",
        {
          body: req.body,
          user: (req as any).user,
          error: err,
        },
      );
      if (err.code === "P2002") {
        return fail(res, 400, "Subject with this name or code already exists");
      }
      if (err?.status === 400) {
        return fail(res, 400, err.message);
      }
      return fail(res, 500, "Failed to create subject");
    }
  };

  update = async (req: Request, res: Response) => {
    try {
      const { name, code, cohortId, parentGroupId, weeklyLessons, totalLessons, teacherIds } =
        req.body ?? {};

      if (name !== undefined && (typeof name !== "string" || !name.trim())) {
        return fail(res, 400, "name is required");
      }

      const parsedWeekly = parseOptionalCount(weeklyLessons, "weeklyLessons", 200);
      const parsedTotal = parseOptionalCount(totalLessons, "totalLessons", 5000);
      const parsedTeachers = parseTeacherIds(teacherIds);
      if (parsedWeekly.error) return fail(res, 400, parsedWeekly.error);
      if (parsedTotal.error) return fail(res, 400, parsedTotal.error);
      if (parsedTeachers.error) return fail(res, 400, parsedTeachers.error);

      const before = await this.subjectService.getById(req.params.id);
      if (!before) {
        return fail(res, 404, "Subject not found");
      }

      const subject = await this.subjectService.update(req.params.id, {
        ...(name !== undefined ? { name: name.trim() } : {}),
        ...(code !== undefined
          ? {
              code:
                typeof code === "string" ? (code.trim() || null) : code,
            }
          : {}),
        ...(cohortId !== undefined ? { cohortId } : {}),
        ...(parentGroupId !== undefined ? { parentGroupId } : {}),
        ...(weeklyLessons !== undefined ? { weeklyLessons: parsedWeekly.value } : {}),
        ...(totalLessons !== undefined ? { totalLessons: parsedTotal.value } : {}),
        ...(teacherIds !== undefined ? { teacherIds: parsedTeachers.value ?? [] } : {}),
      });

      return ok(res, "Subject updated", subject);
    } catch (err: any) {
      console.error(
        "[AdminSubjectController.update] Failed to update subject",
        {
          params: req.params,
          body: req.body,
          user: (req as any).user,
          error: err,
        },
      );
      if (err.code === "P2002") {
        return fail(res, 400, "Subject with this name or code already exists");
      }
      if (err?.status === 400) {
        return fail(res, 400, err.message);
      }
      return fail(res, 500, "Failed to update subject");
    }
  };

  remove = async (req: Request, res: Response) => {
    try {
      await this.subjectService.remove(req.params.id);

      return ok(res, "Subject deleted");
    } catch (err: any) {
      console.error(
        "[AdminSubjectController.remove] Failed to delete subject",
        {
          params: req.params,
          user: (req as any).user,
          error: err,
        },
      );
      return fail(res, 500, "Failed to delete subject: " + err.message);
    }
  };
}
