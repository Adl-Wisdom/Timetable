"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Save,
  Loader2,
  BookOpen,
  Layers,
  Presentation,
  Users,
  Search,
} from "lucide-react";
import { toast } from "sonner";

import { cohortsApi, parentGroupsApi, subjectsApi, teachersApi } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  teacherGlassCard,
  teacherGlassChip,
  teacherGlassInput,
  teacherLightWash,
} from "@/components/teachers/teacherGlass";

type TeacherRow = {
  id: string;
  fullName: string;
};

function parseCount(value: string, max: number) {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > max) return null;
  return parsed;
}

export function SubjectEditView({
  lang,
  dict,
  id,
}: {
  lang: string;
  dict: any;
  id: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const t = dict?.subjects ?? {};

  const [name, setName] = React.useState("");
  const [code, setCode] = React.useState("");
  const [parentGroupId, setParentGroupId] = React.useState("");
  const [cohortId, setCohortId] = React.useState("");
  const [weeklyLessons, setWeeklyLessons] = React.useState("0");
  const [totalLessons, setTotalLessons] = React.useState("0");
  const [teacherIds, setTeacherIds] = React.useState<string[]>([]);
  const [teacherQuery, setTeacherQuery] = React.useState("");

  const { data: cohorts } = useQuery({
    queryKey: ["cohorts"],
    queryFn: () => cohortsApi.list({ take: 1000 }).then((r) => r.data.data),
  });

  const { data: departments } = useQuery({
    queryKey: ["parent-groups"],
    queryFn: () => parentGroupsApi.list({ take: 1000 }).then((r) => r.data.data),
  });

  const { data: teachers, isLoading: teachersLoading } = useQuery({
    queryKey: ["teachers"],
    queryFn: () =>
      teachersApi.list({ take: 1000 }).then((r) => r.data.data as TeacherRow[]),
  });

  const { data: subject, isLoading } = useQuery({
    queryKey: ["subjects", id],
    queryFn: () => subjectsApi.getById(id).then((r) => r.data.data),
  });

  React.useEffect(() => {
    if (!subject) return;
    setName(subject.name ?? "");
    setCode(subject.code ?? "");
    setParentGroupId(subject.parentGroup?.id ?? subject.parentGroupId ?? "");
    setCohortId(subject.cohort?.id ?? subject.cohortId ?? "");
    setWeeklyLessons(String(subject.weeklyLessons ?? 0));
    setTotalLessons(String(subject.totalLessons ?? 0));
    setTeacherIds(
      Array.isArray(subject.teachers)
        ? subject.teachers.map((teacher: TeacherRow) => teacher.id)
        : [],
    );
  }, [subject]);

  const weeklyValue = parseCount(weeklyLessons, 200);
  const totalValue = parseCount(totalLessons, 5000);

  const updateMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      subjectsApi.update(id, payload),
    onSuccess: async () => {
      toast.success(t.updateSuccess ?? dict?.common?.success ?? "Updated successfully");
      await queryClient.invalidateQueries({ queryKey: ["subjects"] });
      await queryClient.invalidateQueries({ queryKey: ["subjects", id] });
      router.push(`/${lang}/dashboard/subjects/${id}/view`);
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message || t.updateError || "Failed to update subject",
      );
    },
  });

  const listsReady = Array.isArray(departments) && Array.isArray(cohorts);
  const canSubmit =
    name.trim().length > 0 &&
    weeklyValue !== null &&
    totalValue !== null &&
    listsReady &&
    !updateMutation.isPending;

  const filteredTeachers = (teachers ?? []).filter((teacher) => {
    const needle = teacherQuery.trim().toLowerCase();
    if (!needle) return true;
    return teacher.fullName.toLowerCase().includes(needle);
  });

  const toggleTeacher = (teacherId: string) => {
    setTeacherIds((prev) =>
      prev.includes(teacherId)
        ? prev.filter((id) => id !== teacherId)
        : [...prev, teacherId],
    );
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-32 space-y-4">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <p className="text-sm text-muted-foreground animate-pulse font-medium">
          {dict?.common?.loading ?? "Loading..."}
        </p>
      </div>
    );
  }

  if (!subject) {
    return (
      <div className="container max-w-7xl py-20 text-center text-muted-foreground">
        {t.notFound ?? "Subject not found"}
      </div>
    );
  }

  return (
    <div className="relative container max-w-7xl py-10 space-y-8 animate-in fade-in duration-500">
      <div className={teacherLightWash} />

      <div className="flex flex-col gap-4 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Link
            href={`/${lang}/dashboard/subjects/${id}/view`}
            className="group flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white/70 text-slate-600 hover:border-primary/30 hover:text-primary transition-all dark:border-border/40 dark:bg-muted/20 dark:text-muted-foreground"
          >
            <ArrowLeft className="h-5 w-5 transition-transform group-hover:-translate-x-0.5" />
          </Link>
          <div className="flex flex-col">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/70 leading-none mb-1">
              {t.editTitle ?? "Edit subject"}
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white/90 leading-none">
              {subject.name}
            </h1>
          </div>
        </div>
        <Button
          type="button"
          disabled={!canSubmit}
          onClick={() => {
            if (!canSubmit || weeklyValue === null || totalValue === null) return;
            updateMutation.mutate({
              name: name.trim(),
              code: code.trim() || null,
              parentGroupId: parentGroupId || null,
              cohortId: cohortId || null,
              weeklyLessons: weeklyValue,
              totalLessons: totalValue,
              teacherIds,
            });
          }}
          className="rounded-2xl h-11 px-6"
        >
          {updateMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              <Save className="h-4 w-4 mr-2" />
              {dict?.common?.save ?? "Save"}
            </>
          )}
        </Button>
      </div>

      <Card className={cn(teacherGlassCard, "shadow-none overflow-hidden")}>
        <CardContent className="p-6 md:p-10">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!canSubmit || weeklyValue === null || totalValue === null) return;
              updateMutation.mutate({
                name: name.trim(),
                code: code.trim() || null,
                parentGroupId: parentGroupId || null,
                cohortId: cohortId || null,
                weeklyLessons: weeklyValue,
                totalLessons: totalValue,
                teacherIds,
              });
            }}
            className="space-y-10"
          >
            <section className="space-y-6">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500 dark:text-white/50">
                  {t.coreSection ?? "Core information"}
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2.5">
                  <Label
                    htmlFor="name"
                    className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80 ml-1"
                  >
                    {t.name ?? "Subject name"} *
                  </Label>
                  <Input
                    id="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={cn("h-12 rounded-2xl px-4", teacherGlassInput)}
                    placeholder={t.namePlaceholder ?? "e.g. Advanced Mathematics"}
                  />
                </div>

                <div className="space-y-2.5">
                  <Label
                    htmlFor="code"
                    className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80 ml-1"
                  >
                    {t.code ?? "Subject code"}
                  </Label>
                  <Input
                    id="code"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    className={cn("h-12 rounded-2xl px-4 font-mono", teacherGlassInput)}
                    placeholder="MATH101"
                  />
                </div>
              </div>
            </section>

            <section className="space-y-6">
              <div className="flex items-center gap-2">
                <Presentation className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500 dark:text-white/50">
                  {t.lessonsSection ?? "Lesson counts"}
                </h3>
              </div>
              <p className="text-sm text-muted-foreground">
                {t.lessonsHint ??
                  "Weekly lessons are used when generating the timetable."}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2.5">
                  <Label
                    htmlFor="weeklyLessons"
                    className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80 ml-1"
                  >
                    {t.weeklyLessons ?? "Weekly lessons"} *
                  </Label>
                  <Input
                    id="weeklyLessons"
                    type="number"
                    min={0}
                    max={200}
                    step={1}
                    value={weeklyLessons}
                    onChange={(e) => setWeeklyLessons(e.target.value)}
                    className={cn("h-12 rounded-2xl px-4", teacherGlassInput)}
                  />
                  {weeklyValue === null ? (
                    <p className="text-xs text-destructive">
                      {t.weeklyLessonsInvalid ??
                        "Enter a whole number from 0 to 200"}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-2.5">
                  <Label
                    htmlFor="totalLessons"
                    className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80 ml-1"
                  >
                    {t.totalLessons ?? "Total lessons"} *
                  </Label>
                  <Input
                    id="totalLessons"
                    type="number"
                    min={0}
                    max={5000}
                    step={1}
                    value={totalLessons}
                    onChange={(e) => setTotalLessons(e.target.value)}
                    className={cn("h-12 rounded-2xl px-4", teacherGlassInput)}
                  />
                  {totalValue === null ? (
                    <p className="text-xs text-destructive">
                      {t.totalLessonsInvalid ??
                        "Enter a whole number from 0 to 5000"}
                    </p>
                  ) : null}
                </div>
              </div>
            </section>

            <section className="space-y-6">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500 dark:text-white/50">
                  {t.placementSection ?? "Academic placement"}
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2.5">
                  <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80 ml-1">
                    {t.department ?? "Department"}
                  </Label>
                  {listsReady ? (
                    <Select
                      key={`dept-${parentGroupId}-${departments.length}`}
                      value={parentGroupId || undefined}
                      onValueChange={setParentGroupId}
                    >
                      <SelectTrigger
                        className={cn("h-12 rounded-2xl px-4", teacherGlassInput)}
                      >
                        <SelectValue
                          placeholder={t.selectDepartment ?? "Select department"}
                        />
                      </SelectTrigger>
                      <SelectContent className="rounded-2xl border-border/40 backdrop-blur-xl">
                        {departments.map((d: any) => (
                          <SelectItem key={d.id} value={d.id} className="rounded-xl">
                            {d.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <div className="h-12 rounded-2xl border border-slate-200 bg-white/70 px-4 text-sm text-muted-foreground flex items-center dark:border-white/10 dark:bg-background/40">
                      {dict?.common?.loading ?? "Loading..."}
                    </div>
                  )}
                </div>

                <div className="space-y-2.5">
                  <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80 ml-1">
                    {t.cohort ?? "Cohort"}
                  </Label>
                  {listsReady ? (
                    <Select
                      key={`cohort-${cohortId}-${cohorts.length}`}
                      value={cohortId || undefined}
                      onValueChange={setCohortId}
                    >
                      <SelectTrigger
                        className={cn("h-12 rounded-2xl px-4", teacherGlassInput)}
                      >
                        <SelectValue placeholder={t.selectCohort ?? "Select cohort"} />
                      </SelectTrigger>
                      <SelectContent className="rounded-2xl border-border/40 backdrop-blur-xl">
                        {cohorts.map((c: any) => (
                          <SelectItem key={c.id} value={c.id} className="rounded-xl">
                            {c.code} {c.year ? `(${c.year})` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <div className="h-12 rounded-2xl border border-slate-200 bg-white/70 px-4 text-sm text-muted-foreground flex items-center dark:border-white/10 dark:bg-background/40">
                      {dict?.common?.loading ?? "Loading..."}
                    </div>
                  )}
                </div>
              </div>
            </section>

            <section className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500 dark:text-white/50">
                    {t.teachersSection ?? "Assigned teachers"}
                  </h3>
                </div>
                <span className="text-xs text-muted-foreground">
                  {teacherIds.length} {t.selectedCount ?? "selected"}
                </span>
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={teacherQuery}
                  onChange={(e) => setTeacherQuery(e.target.value)}
                  placeholder={t.searchTeachers ?? "Search teachers"}
                  className={cn("h-11 rounded-2xl pl-10", teacherGlassInput)}
                />
              </div>

              {teachersLoading ? (
                <p className="text-sm text-muted-foreground">
                  {dict?.common?.loading ?? "Loading..."}
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {filteredTeachers.map((teacher) => {
                    const checked = teacherIds.includes(teacher.id);
                    return (
                      <button
                        key={teacher.id}
                        type="button"
                        onClick={() => toggleTeacher(teacher.id)}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-sm transition-colors",
                          checked
                            ? "border-primary bg-primary text-primary-foreground"
                            : teacherGlassChip,
                        )}
                      >
                        {teacher.fullName}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            <div className="flex items-center justify-end gap-3 pt-6 border-t border-slate-200 dark:border-white/[0.05]">
              <Button
                type="button"
                variant="ghost"
                onClick={() => router.push(`/${lang}/dashboard/subjects/${id}/view`)}
                className="rounded-2xl h-12 px-8"
              >
                {dict?.common?.cancel ?? "Cancel"}
              </Button>
              <Button
                type="submit"
                disabled={!canSubmit}
                className="rounded-2xl h-12 px-10"
              >
                {updateMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    {dict?.common?.save ?? "Save changes"}
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
