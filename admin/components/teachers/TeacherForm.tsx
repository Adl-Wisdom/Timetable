"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Eye, EyeOff, RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  CreateTeacherInput,
  TeacherAvailabilitySlot,
  TeacherWeekday,
  UpdateTeacherInput,
} from "@/types/teacher.types";
import { departmentsApi, subjectsApi, timeSlotsApi } from "@/lib/api";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  teacherGlassCard,
  teacherGlassChip,
  teacherGlassHover,
  teacherGlassInput,
  teacherGlassPanel,
  teacherGlassSlot,
} from "@/components/teachers/teacherGlass";

const WEEKDAYS: Array<{
  key: TeacherWeekday;
  labelKey: string;
  shortUz: string;
  shortEn: string;
}> = [
  { key: "MON", labelKey: "mon", shortUz: "Du", shortEn: "Mon" },
  { key: "TUE", labelKey: "tue", shortUz: "Se", shortEn: "Tue" },
  { key: "WED", labelKey: "wed", shortUz: "Cho", shortEn: "Wed" },
  { key: "THU", labelKey: "thu", shortUz: "Pa", shortEn: "Thu" },
  { key: "FRI", labelKey: "fri", shortUz: "Ju", shortEn: "Fri" },
  { key: "SAT", labelKey: "sat", shortUz: "Sha", shortEn: "Sat" },
  { key: "SUN", labelKey: "sun", shortUz: "Ya", shortEn: "Sun" },
];

const WEEKDAY_KEYS: TeacherWeekday[] = ["MON", "TUE", "WED", "THU", "FRI"];
const WEEKDAY_SAT_KEYS: TeacherWeekday[] = [...WEEKDAY_KEYS, "SAT"];

function slotKey(weekday: TeacherWeekday, timeSlotId: string) {
  return `${weekday}|${timeSlotId}`;
}

interface TeacherFormProps {
  teacher?: {
    id: string;
    fullName: string;
    staffNo: string | null;
    departmentId: string | null;
    email?: string | null;
    phone?: string | null;
    telegram?: string | null;
    note?: string | null;
    subjects?: Array<{ id: string; name: string }>;
    departments?: Array<{ id: string; name: string }>;
    department?: { id: string; name: string } | null;
    availability?: TeacherAvailabilitySlot[];
    user?: {
      email: string;
    } | null;
  };
  lang: string;
  dict: any;
  successHref?: string;
  showPasswordField?: boolean;
  onSubmit: (
    data: (CreateTeacherInput | UpdateTeacherInput) & { password?: string },
  ) => Promise<void>;
}

function generateTeacherPassword() {
  const chars =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  let out = "";
  const arr = new Uint32Array(14);
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(arr);
    for (let i = 0; i < arr.length; i++) {
      out += chars[arr[i]! % chars.length];
    }
  } else {
    for (let i = 0; i < 14; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
  }
  return out;
}

export function TeacherForm({
  teacher,
  lang,
  dict,
  successHref,
  showPasswordField = false,
  onSubmit,
}: TeacherFormProps) {
  const router = useRouter();
  const t = dict?.teachers ?? {};
  const isUz = lang === "uz";
  const requireAvailability = !teacher;

  const [fullName, setFullName] = useState(teacher?.fullName || "");
  const [email, setEmail] = useState(
    teacher?.email || teacher?.user?.email || "",
  );
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [staffNo, setStaffNo] = useState(teacher?.staffNo || "");
  const initialDepartmentIds = useMemo(() => {
    const fromList = (teacher?.departments ?? []).map((d) => d.id);
    if (fromList.length) return fromList;
    if (teacher?.departmentId) return [teacher.departmentId];
    if (teacher?.department?.id) return [teacher.department.id];
    return [];
  }, [teacher?.departments, teacher?.departmentId, teacher?.department?.id]);
  const [selectedDepartmentIds, setSelectedDepartmentIds] =
    useState<string[]>(initialDepartmentIds);
  const [phone, setPhone] = useState(teacher?.phone || "");
  const [telegram, setTelegram] = useState(teacher?.telegram || "");
  const [note, setNote] = useState(teacher?.note || "");
  const [subjectQuery, setSubjectQuery] = useState("");
  const [loading, setLoading] = useState(false);

  const { data: subjects, isLoading: subjectsLoading } = useQuery({
    queryKey: ["subjects"],
    queryFn: () => subjectsApi.list({ take: 1000 }).then((r) => r.data.data),
  });

  const { data: departments, isLoading: departmentsLoading } = useQuery({
    queryKey: ["departments"],
    queryFn: () => departmentsApi.list().then((r) => r.data.data),
  });

  const { data: timeSlots, isLoading: timeSlotsLoading } = useQuery({
    queryKey: ["time-slots"],
    queryFn: () => timeSlotsApi.list().then((r) => r.data.data),
  });

  const teachingSlots = useMemo(() => {
    const rows = (timeSlots ?? []) as Array<{
      id: string;
      slotNumber: number;
      startTime: string;
      endTime: string;
      isBreak?: boolean;
    }>;
    return rows
      .filter((slot) => !slot.isBreak)
      .sort((a, b) => a.slotNumber - b.slotNumber);
  }, [timeSlots]);

  const initialAvailability = useMemo(() => {
    return new Set(
      (teacher?.availability ?? []).map((row) =>
        slotKey(row.weekday, row.timeSlotId),
      ),
    );
  }, [teacher?.availability]);
  const [selectedAvailability, setSelectedAvailability] =
    useState<Set<string>>(initialAvailability);

  const initialSubjectIds = useMemo(
    () => (teacher?.subjects ?? []).map((s) => s.id),
    [teacher?.subjects],
  );
  const [selectedSubjectIds, setSelectedSubjectIds] =
    useState<string[]>(initialSubjectIds);

  const subjectItems = (subjects ?? []) as Array<{ id: string; name: string }>;
  const filteredSubjects = useMemo(() => {
    const q = subjectQuery.trim().toLowerCase();
    if (!q) return subjectItems;
    return subjectItems.filter((subject) =>
      subject.name.toLowerCase().includes(q),
    );
  }, [subjectItems, subjectQuery]);

  const canSubmit =
    fullName.trim().length > 0 &&
    selectedSubjectIds.length > 0 &&
    selectedDepartmentIds.length > 0 &&
    (!requireAvailability || selectedAvailability.size > 0) &&
    (Boolean(teacher) || email.trim().length > 0);

  const toggleSlot = (weekday: TeacherWeekday, timeSlotId: string) => {
    const key = slotKey(weekday, timeSlotId);
    setSelectedAvailability((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleDay = (weekday: TeacherWeekday) => {
    const keys = teachingSlots.map((slot) => slotKey(weekday, slot.id));
    const allSelected =
      keys.length > 0 && keys.every((key) => selectedAvailability.has(key));
    setSelectedAvailability((prev) => {
      const next = new Set(prev);
      for (const key of keys) {
        if (allSelected) next.delete(key);
        else next.add(key);
      }
      return next;
    });
  };

  const togglePara = (timeSlotId: string) => {
    const keys = WEEKDAYS.map((day) => slotKey(day.key, timeSlotId));
    const allSelected = keys.every((key) => selectedAvailability.has(key));
    setSelectedAvailability((prev) => {
      const next = new Set(prev);
      for (const key of keys) {
        if (allSelected) next.delete(key);
        else next.add(key);
      }
      return next;
    });
  };

  const applyDays = (days: TeacherWeekday[]) => {
    const next = new Set<string>();
    for (const day of days) {
      for (const slot of teachingSlots) {
        next.add(slotKey(day, slot.id));
      }
    }
    setSelectedAvailability(next);
  };

  const selectAllAvailability = () => {
    applyDays(WEEKDAYS.map((day) => day.key));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (showPasswordField && password.trim().length > 0 && password.trim().length < 6) {
      toast.error(
        dict?.users?.passwordPlaceholder ||
          "Parol kamida 6 ta belgidan iborat bo'lishi kerak",
      );
      return;
    }
    if (!selectedDepartmentIds.length) {
      toast.error(t.departmentRequired || "Kamida bitta kafedra tanlang");
      return;
    }
    if (!selectedSubjectIds.length) {
      toast.error(t.subjectRequired || "Kamida bitta fan tanlang");
      return;
    }
    if (requireAvailability && !selectedAvailability.size) {
      toast.error(
        t.availabilityRequired ||
          "Kamida bitta ish kuni va dars para tanlang",
      );
      return;
    }

    const availability = Array.from(selectedAvailability).map((key) => {
      const [weekday, timeSlotId] = key.split("|");
      return {
        weekday: weekday as TeacherWeekday,
        timeSlotId,
      };
    });

    setLoading(true);
    try {
      await onSubmit({
        fullName: fullName.trim(),
        ...(email ? { email } : {}),
        ...(showPasswordField && password.trim()
          ? { password: password.trim() }
          : {}),
        staffNo: staffNo || null,
        departmentId: selectedDepartmentIds[0] ?? null,
        departmentIds: selectedDepartmentIds,
        phone: phone || null,
        telegram: telegram || null,
        note: note || null,
        subjectIds: selectedSubjectIds,
        availability,
      });
      router.push(successHref || `/${lang}/dashboard/teachers`);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form id="teacher-form" onSubmit={handleSubmit} className="min-w-0 space-y-6">
      <section className={cn(teacherGlassCard, "p-5 md:p-6")}>
        <div className="mb-5">
          <h2 className="text-lg font-semibold tracking-tight">
            {t.profileSection || "Asosiy ma'lumotlar"}
          </h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="fullName">{t.fullName || "To'liq ism"}</Label>
            <Input
              id="fullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className={cn("h-11 rounded-2xl", teacherGlassInput)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">{t.email || "Elektron pochta"}</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required={!teacher}
              placeholder="user@example.com"
              className={cn("h-11 rounded-2xl", teacherGlassInput)}
            />
          </div>
          {showPasswordField ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="teacher-password">
                  {isUz
                    ? "Vaqtinchalik parol (bo'sh qoldirilsa avtomatik yuboriladi)"
                    : "Temporary password (auto-generated & emailed if empty)"}
                </Label>
                <button
                  type="button"
                  onClick={() => {
                    setPassword(generateTeacherPassword());
                    setShowPassword(true);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <RefreshCw className="h-3 w-3" />
                  {dict?.users?.generatePassword || "Generate"}
                </button>
              </div>
              <div className="relative">
                <Input
                  id="teacher-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    isUz
                      ? "Bo'sh qoldiring — avtomatik yaratilib emailga yuboriladi"
                      : "Leave empty to auto-generate & email via Resend"
                  }
                  className={cn("h-11 rounded-2xl pr-10", teacherGlassInput)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="staffNo">{t.staffNo || "Xodim raqami"}</Label>
            <Input
              id="staffNo"
              value={staffNo}
              onChange={(e) => setStaffNo(e.target.value)}
              className={cn("h-11 rounded-2xl", teacherGlassInput)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">{t.phone || "Telefon"}</Label>
            <Input
              id="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+998..."
              className={cn("h-11 rounded-2xl", teacherGlassInput)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="telegram">{t.telegram || "Telegram"}</Label>
            <Input
              id="telegram"
              value={telegram}
              onChange={(e) => setTelegram(e.target.value)}
              placeholder="@username"
              className={cn("h-11 rounded-2xl", teacherGlassInput)}
            />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="note">{t.note || "Izoh"}</Label>
            <Textarea
              id="note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={cn("min-h-[88px] rounded-2xl", teacherGlassInput)}
            />
          </div>
        </div>
      </section>

      <section className={cn(teacherGlassCard, "p-5 md:p-6")}>
        <div className="mb-5">
          <h2 className="text-lg font-semibold tracking-tight">
            {t.teachingSection || "Kafedra va fanlar"}
          </h2>
        </div>

        <div className="space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <Label>{t.departments || t.department || "Kafedralar"}</Label>
              <span className="text-xs text-muted-foreground">
                {selectedDepartmentIds.length} {t.selectedCount || "tanlangan"}
              </span>
            </div>
            {departmentsLoading ? (
              <div className="text-sm text-muted-foreground">
                {dict?.common?.loading || "Yuklanmoqda..."}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {(departments as Array<{ id: string; name: string }> | undefined)?.map(
                  (department) => {
                    const checked = selectedDepartmentIds.includes(department.id);
                    return (
                      <button
                        key={department.id}
                        type="button"
                        onClick={() => {
                          setSelectedDepartmentIds((prev) =>
                            checked
                              ? prev.filter((id) => id !== department.id)
                              : [...prev, department.id],
                          );
                        }}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-sm transition-colors",
                          checked
                            ? "border-primary bg-primary text-primary-foreground"
                            : teacherGlassChip,
                        )}
                      >
                        {department.name}
                      </button>
                    );
                  },
                )}
              </div>
            )}
            {!selectedDepartmentIds.length ? (
              <p className="text-xs text-destructive">
                {t.departmentRequired || "Kamida bitta kafedra tanlang"}
              </p>
            ) : null}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <Label>{t.subjects || "Fanlar"}</Label>
              <span className="text-xs text-muted-foreground">
                {selectedSubjectIds.length} {t.selectedCount || "tanlangan"}
              </span>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={subjectQuery}
                onChange={(e) => setSubjectQuery(e.target.value)}
                placeholder={t.searchSubjects || "Fan qidirish"}
                className={cn("h-11 rounded-2xl pl-9", teacherGlassInput)}
              />
            </div>
            {subjectsLoading ? (
              <div className="text-sm text-muted-foreground">
                {dict?.common?.loading || "Yuklanmoqda..."}
              </div>
            ) : (
              <div className="flex max-h-[220px] flex-wrap gap-2 overflow-y-auto pr-1">
                {filteredSubjects.map((subject) => {
                  const checked = selectedSubjectIds.includes(subject.id);
                  return (
                    <button
                      key={subject.id}
                      type="button"
                      onClick={() => {
                        setSelectedSubjectIds((prev) =>
                          checked
                            ? prev.filter((id) => id !== subject.id)
                            : [...prev, subject.id],
                        );
                      }}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-sm transition-colors",
                        checked
                          ? "border-primary bg-primary text-primary-foreground"
                          : teacherGlassChip,
                      )}
                    >
                      {subject.name}
                    </button>
                  );
                })}
              </div>
            )}
            {!selectedSubjectIds.length ? (
              <p className="text-xs text-destructive">
                {t.subjectRequired || "Kamida bitta fan tanlang"}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <section className={cn(teacherGlassCard, "p-5 md:p-6")}>
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              {t.availability || "Ish kunlari va darslar"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {requireAvailability
                ? t.availabilityHint ||
                  "O'qituvchi ishlaydigan kun va dars paralarni tanlang."
                : t.availabilityOptional ||
                  "Hech narsa tanlanmasa, o'qituvchi barcha kun va paralarda ishlay oladi."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-9 rounded-xl text-xs"
              onClick={() => applyDays(WEEKDAY_KEYS)}
              disabled={!teachingSlots.length}
            >
              {t.weekdaysPreset || "Du–Ju"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-9 rounded-xl text-xs"
              onClick={() => applyDays(WEEKDAY_SAT_KEYS)}
              disabled={!teachingSlots.length}
            >
              {t.weekdaysSaturdayPreset || "Du–Sha"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-9 rounded-xl text-xs"
              onClick={selectAllAvailability}
              disabled={!teachingSlots.length}
            >
              {t.selectAllSlots || "Hammasini tanlash"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-9 rounded-xl text-xs"
              onClick={() => setSelectedAvailability(new Set())}
            >
              {t.clearSlots || "Tozalash"}
            </Button>
          </div>
        </div>

        <div className="max-w-full overflow-x-auto">
          {timeSlotsLoading ? (
            <div className="text-sm text-muted-foreground">
              {dict?.common?.loading || "Yuklanmoqda..."}
            </div>
          ) : teachingSlots.length ? (
            <table className="w-full min-w-[720px] border-separate border-spacing-1.5 text-xs">
              <thead>
                <tr>
                  <th className="px-2 py-1 text-left font-medium text-muted-foreground">
                    {t.para || "Para"}
                  </th>
                  {WEEKDAYS.map((day) => {
                    const keys = teachingSlots.map((slot) =>
                      slotKey(day.key, slot.id),
                    );
                    const selectedCount = keys.filter((key) =>
                      selectedAvailability.has(key),
                    ).length;
                    const allSelected =
                      keys.length > 0 && selectedCount === keys.length;
                    return (
                      <th key={day.key} className="px-1 py-1 text-center">
                        <button
                          type="button"
                          title={t[day.labelKey]}
                          className={cn(
                            "w-full rounded-xl px-2 py-2 font-medium transition-colors",
                            allSelected
                              ? "bg-primary text-primary-foreground"
                              : selectedCount
                                ? "bg-primary/20 text-primary"
                                : teacherGlassHover,
                          )}
                          onClick={() => toggleDay(day.key)}
                        >
                          {isUz ? day.shortUz : day.shortEn}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {teachingSlots.map((slot) => (
                  <tr key={slot.id}>
                    <td className="whitespace-nowrap px-2 py-1">
                      <button
                        type="button"
                        onClick={() => togglePara(slot.id)}
                        className={cn(
                          "rounded-lg px-1 py-1 text-left text-muted-foreground hover:text-foreground",
                          teacherGlassHover,
                        )}
                      >
                        <span className="font-medium text-foreground">
                          {slot.slotNumber}-para
                        </span>
                        <span className="mt-0.5 block text-[11px]">
                          {slot.startTime}–{slot.endTime}
                        </span>
                      </button>
                    </td>
                    {WEEKDAYS.map((day) => {
                      const checked = selectedAvailability.has(
                        slotKey(day.key, slot.id),
                      );
                      return (
                        <td key={day.key} className="px-1 py-1 text-center">
                          <button
                            type="button"
                            aria-pressed={checked}
                            onClick={() => toggleSlot(day.key, slot.id)}
                            className={cn(
                              "h-10 w-full rounded-xl border text-sm transition-colors",
                              checked
                                ? "border-primary bg-primary text-primary-foreground"
                                : teacherGlassSlot,
                            )}
                          >
                            {checked ? "✓" : ""}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="text-sm text-muted-foreground">
              {t.noTimeSlots || "Dars paralari topilmadi"}
            </div>
          )}
        </div>

        <div className="mt-3 text-xs text-muted-foreground">
          {selectedAvailability.size
            ? `${selectedAvailability.size} ${t.selectedCount || "tanlangan"}`
            : requireAvailability
              ? t.availabilityRequired
              : t.availabilityEmpty}
        </div>
      </section>

      <div className={cn(teacherGlassPanel, "flex flex-wrap items-center justify-end gap-2 p-3")}>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          className="rounded-2xl"
        >
          {dict?.common?.cancel || "Bekor qilish"}
        </Button>
        <Button
          type="submit"
          disabled={loading || !canSubmit}
          className="rounded-2xl px-6"
        >
          {loading
            ? dict?.common?.loading || "Yuklanmoqda..."
            : dict?.common?.save || "Saqlash"}
        </Button>
      </div>
    </form>
  );
}
