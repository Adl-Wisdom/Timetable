import type { Request, Response } from "express";
import { prisma } from "../../config/prisma";
import { fail, ok } from "../../utils/responses";

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function toISODateOnlyUTC(date: Date) {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(
    date.getUTCDate(),
  )}`;
}

export class AdminHolidayController {
  list = async (req: Request, res: Response) => {
    try {
      const year =
        typeof req.query.year === "string" ? Number(req.query.year) : NaN;
      const month =
        typeof req.query.month === "string" ? Number(req.query.month) : NaN;
      const country =
        typeof req.query.country === "string" && req.query.country.trim()
          ? req.query.country.trim().toUpperCase()
          : "UZ";

      if (!Number.isFinite(year) || year < 2000 || year > 2100) {
        return fail(res, 400, "year must be 2000..2100");
      }
      if (
        req.query.month !== undefined &&
        (!Number.isFinite(month) || month < 1 || month > 12)
      ) {
        return fail(res, 400, "month must be 1..12");
      }

      const start =
        Number.isFinite(month) && month >= 1 && month <= 12
          ? new Date(Date.UTC(year, month - 1, 1))
          : new Date(Date.UTC(year, 0, 1));
      const end =
        Number.isFinite(month) && month >= 1 && month <= 12
          ? new Date(Date.UTC(year, month, 1))
          : new Date(Date.UTC(year + 1, 0, 1));

      const rows = await prisma.holiday.findMany({
        where: {
          country,
          date: { gte: start, lt: end },
        },
        orderBy: { date: "asc" },
        take: 400,
      });

      return ok(
        res,
        "Holidays fetched",
        rows.map((row) => ({
          id: row.id,
          date: toISODateOnlyUTC(row.date),
          name: row.name,
          nameUz: row.nameUz,
          country: row.country,
          source: row.source,
        })),
      );
    } catch {
      return fail(res, 500, "Failed to fetch holidays");
    }
  };
}
