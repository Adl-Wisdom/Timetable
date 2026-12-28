import type { Weekday } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { getWeekdayUTC } from "../../utils/weekday";

export type TeacherAvailabilitySlot = {
  weekday: Weekday;
  timeSlotId: string;
};

const WEEKDAYS: Weekday[] = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

export function isWeekday(value: unknown): value is Weekday {
  return typeof value === "string" && WEEKDAYS.includes(value as Weekday);
}

export function parseAvailabilityInput(
  value: unknown,
): TeacherAvailabilitySlot[] | null {
  if (value === undefined) return null;
  if (!Array.isArray(value)) {
    throw new Error("AVAILABILITY_INVALID");
  }

  const out: TeacherAvailabilitySlot[] = [];
  const seen = new Set<string>();
  for (const row of value) {
    const weekday = (row as any)?.weekday;
    const timeSlotId = String((row as any)?.timeSlotId ?? "").trim();
    if (!isWeekday(weekday) || !timeSlotId) {
      throw new Error("AVAILABILITY_INVALID");
    }
    const key = `${weekday}|${timeSlotId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ weekday, timeSlotId });
  }
  return out;
}

export async function loadTeacherAvailabilityMap(teacherIds: string[]) {
  const map = new Map<string, Set<string>>();
  if (!teacherIds.length) return map;

  const rows = await prisma.teacherAvailability.findMany({
    where: { teacherId: { in: teacherIds } },
    select: { teacherId: true, weekday: true, timeSlotId: true },
  });

  for (const row of rows) {
    const set = map.get(row.teacherId) ?? new Set<string>();
    set.add(`${row.weekday}|${row.timeSlotId}`);
    map.set(row.teacherId, set);
  }
  return map;
}

export function teacherCanTeachAt(
  availability: Set<string> | undefined,
  weekday: Weekday,
  timeSlotId: string,
) {
  if (!availability || availability.size === 0) return true;
  return availability.has(`${weekday}|${timeSlotId}`);
}

export async function assertTeacherAvailable(input: {
  teacherId: string;
  dateUtc: Date;
  timeSlotId: string;
}) {
  const rows = await prisma.teacherAvailability.findMany({
    where: { teacherId: input.teacherId },
    select: { weekday: true, timeSlotId: true },
  });
  if (!rows.length) return true;
  const weekday = getWeekdayUTC(input.dateUtc);
  return rows.some(
    (row) => row.weekday === weekday && row.timeSlotId === input.timeSlotId,
  );
}
