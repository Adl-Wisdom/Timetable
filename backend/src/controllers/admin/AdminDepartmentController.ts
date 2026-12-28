import type { Request, Response } from "express";
import { prisma } from "../../config/prisma";
import { fail, ok } from "../../utils/responses";

export class AdminDepartmentController {
  list = async (_req: Request, res: Response) => {
    try {
      const rows = await prisma.department.findMany({
        orderBy: { name: "asc" },
        take: 500,
        select: { id: true, name: true },
      });
      return ok(res, "Departments fetched", rows);
    } catch {
      return fail(res, 500, "Failed to fetch departments");
    }
  };
}
