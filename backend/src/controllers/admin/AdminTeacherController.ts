import type { Request, Response } from "express";
import { AdminTeacherService } from "../../services/admin/AdminTeacherService";
import { parseAvailabilityInput } from "../../services/scheduling/teacherAvailability";
import { created, fail, ok } from "../../utils/responses";

export class AdminTeacherController {
  constructor(private readonly teacherService: AdminTeacherService) {}

  list = async (req: Request, res: Response) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q : undefined;
      const take =
        typeof req.query.take === "string" ? Number(req.query.take) : undefined;
      const skip =
        typeof req.query.skip === "string" ? Number(req.query.skip) : undefined;

      const teachers = await this.teacherService.list({ q, take, skip });
      return ok(res, "Teachers fetched", teachers);
    } catch {
      return fail(res, 500, "Failed to fetch teachers");
    }
  };

  getById = async (req: Request, res: Response) => {
    try {
      const teacher = await this.teacherService.getById(req.params.id);
      if (!teacher) {
        return fail(res, 404, "Teacher not found");
      }
      return ok(res, "Teacher fetched", teacher);
    } catch {
      return fail(res, 500, "Failed to fetch teacher");
    }
  };

  create = async (req: Request, res: Response) => {
    try {
      const {
        fullName,
        email,
        staffNo,
        departmentId,
        departmentIds,
        phone,
        telegram,
        note,
        subjectIds,
        availability,
      } = req.body ?? {};
      if (!fullName || typeof fullName !== "string") {
        return fail(res, 400, "fullName is required");
      }

      let parsedAvailability;
      try {
        parsedAvailability = parseAvailabilityInput(availability) ?? undefined;
      } catch {
        return fail(res, 400, "availability is invalid");
      }

      if (!Array.isArray(subjectIds) || subjectIds.length === 0) {
        return fail(res, 400, "subjectIds is required");
      }

      const safeSubjectIds = subjectIds.filter(
        (x: any) => typeof x === "string",
      );
      if (safeSubjectIds.length === 0) {
        return fail(res, 400, "subjectIds is required");
      }

      const safeEmail = typeof email === "string" ? email : undefined;

      const teacher = await this.teacherService.create({
        fullName,
        ...(safeEmail ? { email: safeEmail } : {}),
        staffNo: typeof staffNo === "string" ? staffNo : (staffNo ?? null),
        departmentId:
          typeof departmentId === "string"
            ? departmentId
            : (departmentId ?? null),
        departmentIds: Array.isArray(departmentIds)
          ? departmentIds.filter((x: any) => typeof x === "string")
          : undefined,
        phone: typeof phone === "string" ? phone : (phone ?? null),
        telegram: typeof telegram === "string" ? telegram : (telegram ?? null),
        note: typeof note === "string" ? note : (note ?? null),
        subjectIds: safeSubjectIds,
        ...(parsedAvailability ? { availability: parsedAvailability } : {}),
      });

      return created(res, "Teacher created", teacher);
    } catch (error: any) {
      if (error?.message === "EMAIL_ALREADY_EXISTS") {
        return fail(res, 400, "User with this email already exists");
      }
      if (error?.message === "SUBJECT_REQUIRED") {
        return fail(res, 400, "Subject selection is required");
      }
      if (error?.message === "DEPARTMENT_REQUIRED") {
        return fail(res, 400, "Department selection is required");
      }
      if (error?.message === "AVAILABILITY_REQUIRED") {
        return fail(res, 400, "Select at least one working day and lesson slot");
      }
      if (error?.message === "AVAILABILITY_INVALID") {
        return fail(res, 400, "Teacher availability is invalid");
      }
      if (
        typeof error?.message === "string" &&
        error.message.startsWith("RESEND_")
      ) {
        return fail(
          res,
          500,
          "Failed to send login credentials email. Check RESEND_API_KEY / RESEND_FROM_EMAIL sender verification.",
        );
      }
      return fail(res, 500, "Failed to create teacher");
    }
  };

  update = async (req: Request, res: Response) => {
    try {
      const {
        fullName,
        email,
        staffNo,
        departmentId,
        departmentIds,
        phone,
        telegram,
        note,
        subjectIds,
        availability,
      } = req.body ?? {};

      let parsedAvailability;
      try {
        parsedAvailability =
          availability !== undefined
            ? parseAvailabilityInput(availability) ?? []
            : undefined;
      } catch {
        return fail(res, 400, "availability is invalid");
      }

      const teacher = await this.teacherService.update(req.params.id, {
        ...(fullName !== undefined ? { fullName } : {}),
        ...(email !== undefined ? { email } : {}),
        ...(staffNo !== undefined ? { staffNo } : {}),
        ...(departmentId !== undefined ? { departmentId } : {}),
        ...(departmentIds !== undefined
          ? {
              departmentIds: Array.isArray(departmentIds)
                ? departmentIds.filter((x: any) => typeof x === "string")
                : [],
            }
          : {}),
        ...(phone !== undefined ? { phone } : {}),
        ...(telegram !== undefined ? { telegram } : {}),
        ...(note !== undefined ? { note } : {}),
        ...(subjectIds !== undefined ? { subjectIds } : {}),
        ...(parsedAvailability !== undefined
          ? { availability: parsedAvailability }
          : {}),
      });

      return ok(res, "Teacher updated", teacher);
    } catch (error: any) {
      if (error?.message === "EMAIL_ALREADY_EXISTS") {
        return fail(res, 400, "User with this email already exists");
      }
      if (error?.message === "SUBJECT_REQUIRED") {
        return fail(res, 400, "Subject selection is required");
      }
      if (error?.message === "DEPARTMENT_REQUIRED") {
        return fail(res, 400, "Department selection is required");
      }
      if (error?.message === "AVAILABILITY_REQUIRED") {
        return fail(res, 400, "Select at least one working day and lesson slot");
      }
      if (error?.message === "AVAILABILITY_INVALID") {
        return fail(res, 400, "Teacher availability is invalid");
      }
      return fail(res, 500, "Failed to update teacher");
    }
  };

  remove = async (req: Request, res: Response) => {
    try {
      await this.teacherService.remove(req.params.id);
      return ok(res, "Teacher deleted");
    } catch {
      return fail(res, 500, "Failed to delete teacher");
    }
  };

  resendCredentials = async (req: Request, res: Response) => {
    try {
      const result = await this.teacherService.resendCredentials(req.params.id);
      return ok(res, "Credentials resent", result);
    } catch (error: any) {
      if (error?.message === "TEACHER_NOT_FOUND") {
        return fail(res, 404, "Teacher not found");
      }
      if (error?.message === "TEACHER_EMAIL_NOT_SET") {
        return fail(res, 400, "Teacher email is not set");
      }
      if (
        typeof error?.message === "string" &&
        error.message.startsWith("RESEND_")
      ) {
        return fail(
          res,
          500,
          "Failed to send login credentials email. Check RESEND_API_KEY / RESEND_FROM_EMAIL sender verification.",
        );
      }
      return fail(res, 500, "Failed to resend credentials");
    }
  };
}
