"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Trash2, Wand2 } from "lucide-react";
import { toast } from "sonner";

import { aiScheduleApi, holidaysApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import { useScheduleBuilder } from "./route/ScheduleBuilderContext";

type RequirementRow = {
  groupId: string;
  subjectId: string;
  teacherId: string;
  roomId: string | null;
};

type HolidayRow = {
  id: string;
  date: string;
  name: string;
  nameUz?: string | null;
};

type WeekdayKey = "SUN" | "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT";

const WEEKDAYS: Array<{ key: WeekdayKey; en: string; uz: string; value: number }> =
  [
    { key: "MON", en: "Mon", uz: "Du", value: 1 },
    { key: "TUE", en: "Tue", uz: "Se", value: 2 },
    { key: "WED", en: "Wed", uz: "Cho", value: 3 },
    { key: "THU", en: "Thu", uz: "Pa", value: 4 },
    { key: "FRI", en: "Fri", uz: "Ju", value: 5 },
    { key: "SAT", en: "Sat", uz: "Sha", value: 6 },
    { key: "SUN", en: "Sun", uz: "Ya", value: 0 },
  ];

const MONTHS = {
  en: [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],
  uz: [
    "Yanvar",
    "Fevral",
    "Mart",
    "Aprel",
    "May",
    "Iyun",
    "Iyul",
    "Avgust",
    "Sentabr",
    "Oktabr",
    "Noyabr",
    "Dekabr",
  ],
} as const;

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function emptyRequirement(): RequirementRow {
  return { groupId: "", subjectId: "", teacherId: "", roomId: null };
}

function countWorkingDays(params: {
  year: number;
  month: number;
  workingDays: number[];
  holidays: string[];
}) {
  const holidaySet = new Set(params.holidays);
  const workingDaySet = new Set(params.workingDays);
  const daysInMonth = new Date(
    Date.UTC(params.year, params.month, 0),
  ).getUTCDate();
  let count = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(Date.UTC(params.year, params.month - 1, day));
    const iso = `${params.year}-${pad2(params.month)}-${pad2(day)}`;
    if (!workingDaySet.has(date.getUTCDay())) continue;
    if (holidaySet.has(iso)) continue;
    count += 1;
  }

  return count;
}

function listWorkingDates(params: {
  year: number;
  month: number;
  workingDays: number[];
  holidays: string[];
}) {
  const holidaySet = new Set(params.holidays);
  const workingDaySet = new Set(params.workingDays);
  const daysInMonth = new Date(
    Date.UTC(params.year, params.month, 0),
  ).getUTCDate();
  const dates: string[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(Date.UTC(params.year, params.month - 1, day));
    const iso = `${params.year}-${pad2(params.month)}-${pad2(day)}`;
    if (!workingDaySet.has(date.getUTCDay())) continue;
    if (holidaySet.has(iso)) continue;
    dates.push(iso);
  }

  return dates;
}

const JS_DAY_TO_WEEKDAY: WeekdayKey[] = [
  "SUN",
  "MON",
  "TUE",
  "WED",
  "THU",
  "FRI",
  "SAT",
];

function teacherMonthCapacity(params: {
  teacher: { availability?: Array<{ weekday: string; timeSlotId: string }> };
  dates: string[];
  timeSlots: Array<{ id: string; isBreak?: boolean }>;
  fallback: number;
}) {
  const teachingSlots = params.timeSlots.filter((slot) => !slot.isBreak);
  const availability = params.teacher.availability ?? [];
  if (!availability.length) return params.fallback;

  const allowed = new Set(
    availability.map((row) => `${row.weekday}|${row.timeSlotId}`),
  );
  let count = 0;
  for (const iso of params.dates) {
    const date = new Date(`${iso}T00:00:00Z`);
    const weekday = JS_DAY_TO_WEEKDAY[date.getUTCDay()] ?? "MON";
    for (const slot of teachingSlots) {
      if (allowed.has(`${weekday}|${slot.id}`)) count += 1;
    }
  }
  return count;
}

export function AIScheduleGenerateView({
  lang,
  dict,
}: {
  lang: string;
  dict: any;
}) {
  const router = useRouter();
  const {
    month,
    year,
    groups,
    subjects,
    teachers,
    classrooms,
    timeSlots,
    loadingMeta,
    reloadGrid,
    setPageBusy,
  } = useScheduleBuilder();

  const t = dict?.schedule ?? {};
  const monthValue = `${year}-${pad2(month)}`;
  const monthLabel =
    (lang === "uz" ? MONTHS.uz : MONTHS.en)[month - 1] ?? String(month);
  const manageHref = `/${lang}/dashboard/schedule/manage?month=${encodeURIComponent(monthValue)}`;

  const [workingDays, setWorkingDays] = useState<Record<WeekdayKey, boolean>>({
    MON: true,
    TUE: true,
    WED: true,
    THU: true,
    FRI: true,
    SAT: false,
    SUN: false,
  });
  const [holidays, setHolidays] = useState<HolidayRow[]>([]);
  const [selectedHolidayDates, setSelectedHolidayDates] = useState<string[]>([]);
  const [customHoliday, setCustomHoliday] = useState("");
  const [notes, setNotes] = useState("");
  const [requirements, setRequirements] = useState<RequirementRow[]>([
    emptyRequirement(),
  ]);
  const [loadingHolidays, setLoadingHolidays] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const run = async () => {
      setLoadingHolidays(true);
      try {
        const res = await holidaysApi.list({ year, month });
        const rows = (res.data?.data ?? []) as HolidayRow[];
        if (!active) return;
        setHolidays(rows);
        setSelectedHolidayDates(rows.map((row) => row.date));
      } catch (err: any) {
        if (!active) return;
        toast.error(
          err?.response?.data?.message ??
            t.holidaysLoadFailed ??
            "Failed to load holidays",
        );
        setHolidays([]);
        setSelectedHolidayDates([]);
      } finally {
        if (active) setLoadingHolidays(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [month, year, t.holidaysLoadFailed]);

  const selectedWorkingDayValues = () =>
    WEEKDAYS.filter((day) => workingDays[day.key]).map((day) => day.value);

  const holidayDates = useMemo(
    () => Array.from(new Set(selectedHolidayDates)).sort(),
    [selectedHolidayDates],
  );

  const subjectsById = useMemo(() => {
    const map = new Map(subjects.map((subject) => [subject.id, subject]));
    return map;
  }, [subjects]);

  const workingDayCount = useMemo(
    () =>
      countWorkingDays({
        year,
        month,
        workingDays: selectedWorkingDayValues(),
        holidays: holidayDates,
      }),
    [year, month, workingDays, holidayDates],
  );

  const teachingSlotCount = useMemo(
    () => timeSlots.filter((slot) => !slot.isBreak).length,
    [timeSlots],
  );

  const monthSlotCapacity = workingDayCount * teachingSlotCount;

  const workingDates = useMemo(
    () =>
      listWorkingDates({
        year,
        month,
        workingDays: selectedWorkingDayValues(),
        holidays: holidayDates,
      }),
    [year, month, workingDays, holidayDates],
  );

  const teacherCapacityById = useMemo(() => {
    const map = new Map<string, number>();
    for (const teacher of teachers) {
      map.set(
        teacher.id,
        teacherMonthCapacity({
          teacher,
          dates: workingDates,
          timeSlots,
          fallback: monthSlotCapacity,
        }),
      );
    }
    return map;
  }, [teachers, workingDates, timeSlots, monthSlotCapacity]);

  function lessonsForSubject(subjectId: string) {
    const weekly = Number(subjectsById.get(subjectId)?.weeklyLessons ?? 0);
    if (!Number.isFinite(weekly) || weekly <= 0 || workingDayCount <= 0) return 0;
    return Math.max(1, Math.round((weekly * workingDayCount) / 5));
  }

  function teachersForSubject(subjectId: string) {
    return teachers.filter((teacher) =>
      (teacher.subjects ?? []).some((subject) => subject.id === subjectId),
    );
  }

  function subjectsForGroup(group: (typeof groups)[number]) {
    const parentName = group.parentGroup?.name?.trim();
    if (!parentName) return [];

    const usable = subjects.filter((subject) => {
      const weekly = Number(subject.weeklyLessons ?? 0);
      return (
        Number.isFinite(weekly) &&
        weekly > 0 &&
        teachersForSubject(subject.id).length > 0
      );
    });

    const groupName = group.name.trim().toUpperCase();
    const levelMatch = groupName.match(/^N([2-5])/);
    if (levelMatch) {
      const levelSubjects = usable.filter((subject) =>
        subject.name.toUpperCase().includes(`N${levelMatch[1]}`),
      );
      if (levelSubjects.length) return levelSubjects;
    }

    return usable.filter(
      (subject) => subject.parentGroup?.name?.trim() === parentName,
    );
  }

  function fillTestRequirements() {
    if (loadingMeta) {
      toast.error(t.fillTestRequirementsLoading ?? "Data is still loading");
      return;
    }

    if (monthSlotCapacity <= 0) {
      toast.error(
        t.fillTestRequirementsEmpty ??
          "No matching groups, subjects, or teachers found",
      );
      return;
    }

    const remainingTeacher = new Map(
      teachers.map((teacher) => [
        teacher.id,
        teacherCapacityById.get(teacher.id) ?? monthSlotCapacity,
      ]),
    );
    const next: RequirementRow[] = [];

    for (const group of groups) {
      const groupSubjects = subjectsForGroup(group);
      if (!groupSubjects.length) continue;

      const planned = groupSubjects.map((subject) => ({
        subject,
        lessons: lessonsForSubject(subject.id),
        teachers: teachersForSubject(subject.id),
      }));
      if (planned.some((row) => row.lessons <= 0 || !row.teachers.length)) {
        continue;
      }

      const groupLessons = planned.reduce((sum, row) => sum + row.lessons, 0);
      if (groupLessons > monthSlotCapacity) continue;

      const trialTeacher = new Map(remainingTeacher);
      const assigned: RequirementRow[] = [];
      let possible = true;

      for (const row of planned) {
        const teacher = [...row.teachers]
          .sort(
            (a, b) =>
              (trialTeacher.get(b.id) ?? 0) - (trialTeacher.get(a.id) ?? 0),
          )
          .find((item) => (trialTeacher.get(item.id) ?? 0) >= row.lessons);
        if (!teacher) {
          possible = false;
          break;
        }
        trialTeacher.set(
          teacher.id,
          (trialTeacher.get(teacher.id) ?? 0) - row.lessons,
        );
        assigned.push({
          groupId: group.id,
          subjectId: row.subject.id,
          teacherId: teacher.id,
          roomId: null,
        });
      }

      if (!possible) continue;

      for (const [teacherId, remaining] of trialTeacher) {
        remainingTeacher.set(teacherId, remaining);
      }
      next.push(...assigned);
    }

    if (!next.length) {
      toast.error(
        t.fillTestRequirementsEmpty ??
          "No matching groups, subjects, or teachers found",
      );
      return;
    }

    setRequirements(next);
    toast.success(
      `${next.length} ${t.fillTestRequirementsDone ?? "requirements filled"}`,
    );
  }

  function addRequirementRow() {
    setRequirements((prev) => [...prev, emptyRequirement()]);
  }

  function removeRequirementRow(idx: number) {
    setRequirements((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      return next.length ? next : [emptyRequirement()];
    });
  }

  function setRow(idx: number, patch: Partial<RequirementRow>) {
    setRequirements((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)),
    );
  }

  function toggleHoliday(date: string, checked: boolean) {
    setSelectedHolidayDates((prev) =>
      checked ? Array.from(new Set([...prev, date])) : prev.filter((d) => d !== date),
    );
  }

  function addCustomHoliday() {
    const date = customHoliday.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      toast.error(t.holidayDateInvalid ?? "Enter a valid holiday date");
      return;
    }
    if (!date.startsWith(`${monthValue}-`)) {
      toast.error(
        t.holidayDateMonth ?? "Holiday date must be in the selected month",
      );
      return;
    }
    setHolidays((prev) =>
      prev.some((row) => row.date === date)
        ? prev
        : [
            ...prev,
            {
              id: `custom-${date}`,
              date,
              name: t.customHoliday ?? "Custom holiday",
              nameUz: t.customHoliday ?? "Custom holiday",
            },
          ].sort((a, b) => a.date.localeCompare(b.date)),
    );
    setSelectedHolidayDates((prev) => Array.from(new Set([...prev, date])));
    setCustomHoliday("");
  }

  async function onGenerate() {
    if (submitting) return;

    const wd = selectedWorkingDayValues();
    if (!wd.length) {
      toast.error(t.workingDaysRequired ?? "Select at least one working day");
      return;
    }

    const filled = requirements.filter(
      (row) => row.groupId || row.subjectId || row.teacherId,
    );
    if (!filled.length) {
      toast.error(t.requirementRequired ?? "Add at least one requirement");
      return;
    }

    const normalizedReqs = filled.map((row) => ({
      groupId: row.groupId,
      subjectId: row.subjectId,
      teacherId: row.teacherId,
      roomId: row.roomId,
      lessons: lessonsForSubject(row.subjectId),
    }));

    for (const [i, row] of normalizedReqs.entries()) {
      if (!row.groupId || !row.subjectId || !row.teacherId) {
        toast.error(
          `${t.requirement ?? "Requirement"} #${i + 1}: ${
            t.requirementFields ?? "group, subject, teacher are required"
          }`,
        );
        return;
      }
      if (!Number.isFinite(row.lessons) || row.lessons < 1 || row.lessons > 2000) {
        toast.error(
          `${t.requirement ?? "Requirement"} #${i + 1}: ${
            t.lessonsFromSubjectMissing ??
            "subject has no weekly lesson count"
          }`,
        );
        return;
      }
    }

    const lessonsByGroup = new Map<string, number>();
    const lessonsByTeacher = new Map<string, number>();
    for (const row of normalizedReqs) {
      lessonsByGroup.set(
        row.groupId,
        (lessonsByGroup.get(row.groupId) ?? 0) + row.lessons,
      );
      lessonsByTeacher.set(
        row.teacherId,
        (lessonsByTeacher.get(row.teacherId) ?? 0) + row.lessons,
      );
    }

    for (const [groupId, lessons] of lessonsByGroup) {
      if (lessons > monthSlotCapacity) {
        const groupName =
          groups.find((group) => group.id === groupId)?.name ?? groupId;
        toast.error(
          `${groupName}: ${lessons} ${t.lessonsNeeded ?? "lessons needed"}, ${monthSlotCapacity} ${
            t.slotsAvailable ?? "slots available this month"
          }`,
        );
        return;
      }
    }

    for (const [teacherId, lessons] of lessonsByTeacher) {
      const capacity =
        teacherCapacityById.get(teacherId) ?? monthSlotCapacity;
      if (lessons > capacity) {
        const teacherName =
          teachers.find((teacher) => teacher.id === teacherId)?.fullName ??
          teacherId;
        toast.error(
          `${teacherName}: ${lessons} ${t.lessonsNeeded ?? "lessons needed"}, ${capacity} ${
            t.slotsAvailable ?? "slots available this month"
          }`,
        );
        return;
      }
    }

    setPageBusy({ label: t.generating ?? "Generating with AI…" });
    setSubmitting(true);
    try {
      const res = await aiScheduleApi.generate({
        month,
        year,
        workingDays: wd,
        holidays: holidayDates,
        requirements: normalizedReqs,
        notes: notes.trim() ? notes.trim() : undefined,
      });

      const created = res.data?.data?.created;
      toast.success(
        typeof created === "number"
          ? `${t.generated ?? "Schedule generated"} (${created})`
          : (t.generated ?? "Schedule generated"),
      );
      await reloadGrid();
      router.push(manageHref);
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message ??
          t.generateFailed ??
          "Failed to generate schedule",
      );
    } finally {
      setSubmitting(false);
      setPageBusy(null);
    }
  }

  async function onOneTapGenerate() {
    if (submitting) return;

    const wd = selectedWorkingDayValues();
    if (!wd.length) {
      toast.error(t.workingDaysRequired ?? "Select at least one working day");
      return;
    }

    setPageBusy({ label: t.oneTapGenerating ?? "One tap generating…" });
    setSubmitting(true);
    try {
      const res = await aiScheduleApi.oneTapGenerate({
        month,
        year,
        workingDays: wd,
        holidays: holidayDates,
        notes: notes.trim() ? notes.trim() : undefined,
      });

      const created = res.data?.data?.created;
      toast.success(
        typeof created === "number"
          ? `${t.generated ?? "Schedule generated"} (${created})`
          : (t.generated ?? "Schedule generated"),
      );
      await reloadGrid();
      router.push(manageHref);
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message ??
          t.oneTapFailed ??
          "Failed to one tap generate schedule",
      );
    } finally {
      setSubmitting(false);
      setPageBusy(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <Link
        href={manageHref}
        className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="mr-2 h-4 w-4" />
        {t.backToSchedule ?? "Back to schedule"}
      </Link>

      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          {t.aiGenerateTitle ?? "Generate with AI"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t.aiGenerateDescription ??
            "Working days, holidays, and requirements for the open schedule month."}
        </p>
      </div>

      <div className="rounded-[28px] border border-border/40 bg-muted/10 px-5 py-4">
        <div className="text-xs font-medium uppercase tracking-widest text-muted-foreground/70">
          {t.scheduleMonth ?? "Schedule month"}
        </div>
        <div className="mt-1 text-lg font-semibold">
          {monthLabel} {year}
        </div>
      </div>

      <section className="space-y-3 rounded-[28px] border border-border/40 bg-muted/10 p-5">
        <h2 className="text-sm font-semibold">{t.workingDays ?? "Working days"}</h2>
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map((day) => {
            const selected = workingDays[day.key];
            return (
              <button
                key={day.key}
                type="button"
                onClick={() =>
                  setWorkingDays((prev) => ({
                    ...prev,
                    [day.key]: !prev[day.key],
                  }))
                }
                className={cn(
                  "h-10 min-w-12 rounded-2xl border px-3 text-sm font-medium transition-colors",
                  selected
                    ? "border-foreground bg-foreground text-background"
                    : "border-border/50 bg-background hover:bg-muted/40",
                )}
              >
                {lang === "uz" ? day.uz : day.en}
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3 rounded-[28px] border border-border/40 bg-muted/10 p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">{t.holidays ?? "Holidays"}</h2>
          <span className="text-xs text-muted-foreground">
            {holidayDates.length} {t.selected ?? "selected"}
          </span>
        </div>

        {loadingHolidays ? (
          <p className="text-sm text-muted-foreground">
            {dict?.common?.loading ?? "Loading..."}
          </p>
        ) : holidays.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t.noHolidays ?? "No official holidays in this month."}
          </p>
        ) : (
          <div className="space-y-2">
            {holidays.map((holiday) => {
              const checked = selectedHolidayDates.includes(holiday.date);
              const label =
                lang === "uz" ? holiday.nameUz || holiday.name : holiday.name;
              return (
                <label
                  key={holiday.id}
                  className="flex items-center gap-3 rounded-2xl border border-border/40 bg-background px-3 py-3"
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(value) =>
                      toggleHoliday(holiday.date, Boolean(value))
                    }
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium">{label}</div>
                    <div className="text-xs text-muted-foreground">
                      {holiday.date}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            type="date"
            value={customHoliday}
            min={`${monthValue}-01`}
            max={`${monthValue}-31`}
            onChange={(e) => setCustomHoliday(e.target.value)}
            className="rounded-xl"
          />
          <Button
            type="button"
            variant="outline"
            className="rounded-xl"
            onClick={addCustomHoliday}
          >
            {t.addHoliday ?? "Add holiday"}
          </Button>
        </div>
      </section>

      <section className="space-y-3 rounded-[28px] border border-border/40 bg-muted/10 p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">
            {t.requirements ?? "Requirements"}
          </h2>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              className="rounded-xl"
              onClick={fillTestRequirements}
              disabled={loadingMeta || submitting}
            >
              <Wand2 className="mr-2 h-4 w-4" />
              {t.fillTestRequirements ?? "Fill for test"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              onClick={addRequirementRow}
            >
              <Plus className="mr-2 h-4 w-4" />
              {t.addRequirement ?? "Add requirement"}
            </Button>
          </div>
        </div>

        <div className="space-y-3">
          {requirements.map((row, idx) => (
            <div
              key={idx}
              className="space-y-3 rounded-2xl border border-border/40 bg-background p-4"
            >
              <div className="flex items-center justify-between">
                <div className="text-xs font-medium uppercase tracking-widest text-muted-foreground/70">
                  {t.requirement ?? "Requirement"} {idx + 1}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-xl"
                  onClick={() => removeRequirementRow(idx)}
                  aria-label={t.deleteRequirement ?? "Delete requirement"}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-2">
                  <Label>{t.group ?? "Group"}</Label>
                  <Select
                    value={row.groupId}
                    onValueChange={(value) => setRow(idx, { groupId: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t.select ?? "Select"} />
                    </SelectTrigger>
                    <SelectContent>
                      {groups.map((group) => (
                        <SelectItem key={group.id} value={group.id}>
                          {group.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>{t.subject ?? "Subject"}</Label>
                  <Select
                    value={row.subjectId}
                    onValueChange={(value) => {
                      const matching = teachers.filter((teacher) =>
                        (teacher.subjects ?? []).some(
                          (subject) => subject.id === value,
                        ),
                      );
                      setRow(idx, {
                        subjectId: value,
                        teacherId:
                          matching.length === 1
                            ? matching[0]!.id
                            : matching.some(
                                  (teacher) => teacher.id === row.teacherId,
                                )
                              ? row.teacherId
                              : "",
                      });
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t.select ?? "Select"} />
                    </SelectTrigger>
                    <SelectContent>
                      {subjects.map((subject) => (
                        <SelectItem key={subject.id} value={subject.id}>
                          {subject.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>{t.teacher ?? "Teacher"}</Label>
                  <Select
                    value={row.teacherId}
                    onValueChange={(value) => setRow(idx, { teacherId: value })}
                    disabled={!row.subjectId}
                  >
                    <SelectTrigger>
                      <SelectValue
                        placeholder={
                          row.subjectId
                            ? (t.select ?? "Select")
                            : (t.selectSubjectFirst ?? "Select subject first")
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {teachers
                        .filter((teacher) =>
                          (teacher.subjects ?? []).some(
                            (subject) => subject.id === row.subjectId,
                          ),
                        )
                        .map((teacher) => (
                          <SelectItem key={teacher.id} value={teacher.id}>
                            {teacher.fullName}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  {row.subjectId &&
                  !teachers.some((teacher) =>
                    (teacher.subjects ?? []).some(
                      (subject) => subject.id === row.subjectId,
                    ),
                  ) ? (
                    <p className="text-xs text-muted-foreground">
                      {t.noTeachersForSubject ??
                        "No teachers are assigned to this subject"}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <Label>{t.room ?? "Room"}</Label>
                  <Select
                    value={row.roomId ?? "__none"}
                    onValueChange={(value) =>
                      setRow(idx, { roomId: value === "__none" ? null : value })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t.optional ?? "Optional"} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none">
                        {t.noRoom ?? "No room"}
                      </SelectItem>
                      {classrooms.map((room) => (
                        <SelectItem key={room.id} value={room.id}>
                          {room.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

              </div>

              {row.subjectId ? (
                <p className="text-sm text-muted-foreground">
                  {lessonsForSubject(row.subjectId) > 0
                    ? `${t.lessons ?? "Lessons"}: ${lessonsForSubject(row.subjectId)} · ${
                        subjectsById.get(row.subjectId)?.weeklyLessons ?? 0
                      }/${t.perWeek ?? "week"} · ${workingDayCount} ${
                        t.workingDaysCount ?? "working days"
                      }`
                    : (t.lessonsFromSubjectMissing ??
                      "This subject has no weekly lesson count")}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3 rounded-[28px] border border-border/40 bg-muted/10 p-5">
        <h2 className="text-sm font-semibold">{t.notes ?? "Notes"}</h2>
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t.notesPlaceholder ?? "Optional notes for the generator"}
          className="min-h-24"
        />
      </section>

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          className="rounded-2xl"
          onClick={() => router.push(manageHref)}
          disabled={submitting}
        >
          {dict?.common?.cancel ?? "Cancel"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="rounded-2xl"
          onClick={onOneTapGenerate}
          disabled={submitting}
        >
          {submitting
            ? (t.generatingShort ?? "Generating…")
            : (t.oneTapGenerate ?? "One tap generate")}
        </Button>
        <Button
          type="button"
          className="rounded-2xl"
          onClick={onGenerate}
          disabled={submitting}
        >
          {submitting
            ? (t.generatingShort ?? "Generating…")
            : (t.generateSchedule ?? "Generate schedule")}
        </Button>
      </div>
    </div>
  );
}
