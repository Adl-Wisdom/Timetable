import type { Request, Response } from "express";
import { AdminGroupService } from "../../services/admin/AdminGroupService";
import { created, fail, ok } from "../../utils/responses";

export class AdminGroupController {
  constructor(private readonly groupService: AdminGroupService) {}

  list = async (req: Request, res: Response) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q : undefined;
      const take =
        typeof req.query.take === "string" ? Number(req.query.take) : undefined;
      const skip =
        typeof req.query.skip === "string" ? Number(req.query.skip) : undefined;

      const groups = await this.groupService.list({ q, take, skip });
      return ok(res, "Groups fetched", groups);
    } catch {
      return fail(res, 500, "Failed to fetch groups");
    }
  };

  getById = async (req: Request, res: Response) => {
    try {
      const group = await this.groupService.getById(req.params.id);
      if (!group) {
        return fail(res, 404, "Group not found");
      }
      return ok(res, "Group fetched", group);
    } catch {
      return fail(res, 500, "Failed to fetch group");
    }
  };

  create = async (req: Request, res: Response) => {
    try {
      const { name, cohortId, parentGroupId } = req.body ?? {};
      if (!name || typeof name !== "string") {
        return fail(res, 400, "name is required");
      }

      if (
        cohortId !== undefined &&
        cohortId !== null &&
        typeof cohortId !== "string"
      ) {
        return fail(res, 400, "cohortId must be a string or null");
      }

      if (
        parentGroupId !== undefined &&
        parentGroupId !== null &&
        typeof parentGroupId !== "string"
      ) {
        return fail(res, 400, "parentGroupId must be a string or null");
      }

      const group = await this.groupService.create({
        name,
        cohortId: cohortId === "" ? null : (cohortId as any),
        parentGroupId: parentGroupId === "" ? null : (parentGroupId as any),
      });

      return created(res, "Group created", group);
    } catch {
      return fail(res, 500, "Failed to create group");
    }
  };

  update = async (req: Request, res: Response) => {
    try {
      const { name, parentGroupId, cohortId } = req.body ?? {};

      if (
        parentGroupId !== undefined &&
        parentGroupId !== null &&
        typeof parentGroupId !== "string"
      ) {
        return fail(res, 400, "parentGroupId must be a string or null");
      }

      const normalizedParentGroupId =
        parentGroupId === ""
          ? null
          : (parentGroupId as string | null | undefined);

      if (
        cohortId !== undefined &&
        cohortId !== null &&
        typeof cohortId !== "string"
      ) {
        return fail(res, 400, "cohortId must be a string or null");
      }

      const normalizedCohortId =
        cohortId === "" ? null : (cohortId as string | null | undefined);

      const group = await this.groupService.update(req.params.id, {
        ...(name !== undefined ? { name } : {}),
        ...(normalizedCohortId !== undefined
          ? { cohortId: normalizedCohortId }
          : {}),
        ...(normalizedParentGroupId !== undefined
          ? { parentGroupId: normalizedParentGroupId }
          : {}),
      });

      return ok(res, "Group updated", group);
    } catch {
      return fail(res, 500, "Failed to update group");
    }
  };

  addStudents = async (req: Request, res: Response) => {
    try {
      const rawIds = req.body?.studentIds;
      if (!Array.isArray(rawIds) || rawIds.length === 0) {
        return fail(res, 400, "studentIds must be a non-empty array");
      }

      const studentIds = rawIds.filter(
        (id: unknown): id is string => typeof id === "string" && id.length > 0,
      );
      if (studentIds.length === 0) {
        return fail(res, 400, "studentIds must be a non-empty array");
      }

      const group = await this.groupService.addStudents(
        req.params.id,
        studentIds,
      );
      return ok(res, "Students added to group", group);
    } catch (error: any) {
      if (error?.message === "GROUP_NOT_FOUND") {
        return fail(res, 404, "Group not found");
      }
      if (error?.message === "STUDENT_NOT_FOUND") {
        return fail(res, 404, "One or more students were not found");
      }
      if (error?.message === "STUDENT_IDS_REQUIRED") {
        return fail(res, 400, "studentIds must be a non-empty array");
      }
      return fail(res, 500, "Failed to add students to group");
    }
  };

  remove = async (req: Request, res: Response) => {
    try {
      await this.groupService.remove(req.params.id);
      return ok(res, "Group deleted");
    } catch {
      return fail(res, 500, "Failed to delete group");
    }
  };
}
