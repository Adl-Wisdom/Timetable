"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Pencil,
  Eye,
  Trash2,
  Search,
  BookOpen,
  LayoutGrid,
  Layers,
  MoreVertical,
  Presentation,
} from "lucide-react";

import { subjectsApi } from "@/lib/api";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  teacherGlassChip,
  teacherGlassInput,
  teacherLightWash,
} from "@/components/teachers/teacherGlass";

type Subject = {
  id: string;
  name: string;
  code: string | null;
  weeklyLessons?: number;
  totalLessons?: number;
  cohort?: {
    id: string;
    code: string;
    sortOrder: number;
    year?: number | null;
  } | null;
  parentGroup?: { id: string; name: string } | null;
  updatedAt: string;
  _count?: {
    teachers: number;
    lessons: number;
  };
};

const FIXED_DEPARTMENTS = [
  "IT",
  "Japanese",
  "Partner University",
  "Employability/Cowork",
  "Language University",
] as const;

export function SubjectsView({ lang, dict }: { lang: string; dict: any }) {
  const queryClient = useQueryClient();
  const [deleteId, setDeleteId] = React.useState<string | null>(null);
  const [q, setQ] = React.useState("");
  const t = dict?.subjects ?? {};

  const { data: subjects, isLoading } = useQuery({
    queryKey: ["subjects"],
    queryFn: () =>
      subjectsApi.list({ take: 1000 }).then((r) => r.data.data as Subject[]),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => subjectsApi.remove(id),
    onSuccess: async () => {
      setDeleteId(null);
      toast.success(t.deleteSuccess ?? dict?.common?.success ?? "Deleted successfully");
      await queryClient.invalidateQueries({ queryKey: ["subjects"] });
    },
  });

  const filtered = (subjects ?? []).filter((s) => {
    const needle = q.trim().toLowerCase();
    if (!needle) return true;
    return `${s.name} ${s.code ?? ""} ${s.parentGroup?.name ?? ""} ${s.cohort?.code ?? ""}`
      .toLowerCase()
      .includes(needle);
  });

  const subjectsByDept = React.useMemo(() => {
    const out = new Map<string, Subject[]>();
    for (const s of filtered) {
      const deptName = s.parentGroup?.name ?? "(No department)";
      const list = out.get(deptName) ?? [];
      list.push(s);
      out.set(deptName, list);
    }
    return out;
  }, [filtered]);

  const allDepts = React.useMemo(() => {
    const existing = Array.from(subjectsByDept.keys());
    const ordered = FIXED_DEPARTMENTS.filter((n) => existing.includes(n));
    const others = existing
      .filter((n) => !FIXED_DEPARTMENTS.includes(n as any))
      .sort();
    return [...ordered, ...others];
  }, [subjectsByDept]);

  const renderCohortGroups = (deptSubjects: Subject[]) => {
    const byCohort = new Map<string, Subject[]>();
    deptSubjects.forEach((s) => {
      const cCode = s.cohort?.code ?? "(No cohort)";
      const list = byCohort.get(cCode) ?? [];
      list.push(s);
      byCohort.set(cCode, list);
    });

    return (
      <div className="space-y-10 py-4 px-1">
        {Array.from(byCohort.entries()).map(([cohortCode, list]) => (
          <div key={cohortCode} className="space-y-5">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-3 py-1 dark:border-white/10 dark:bg-white/5">
                <Layers className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-[11px] font-bold tracking-wider uppercase text-slate-700 dark:text-white/80">
                  {cohortCode}
                </span>
              </div>
              <div className="h-[1px] flex-1 bg-gradient-to-r from-slate-200 to-transparent dark:from-white/10" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {list
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((subject) => (
                  <div key={subject.id} className="group relative">
                    <Link
                      href={`/${lang}/dashboard/subjects/${subject.id}/view`}
                      className="flex items-center justify-between p-5 rounded-[22px] border border-slate-200/80 bg-white/70 shadow-[0_8px_24px_rgba(15,23,42,0.06)] backdrop-blur-xl transition-all hover:bg-white hover:border-slate-300 hover:translate-y-[-2px] active:scale-[0.98] dark:border-white/[0.06] dark:bg-white/[0.03] dark:shadow-none dark:backdrop-blur-none dark:hover:bg-white/[0.06] dark:hover:border-white/20"
                    >
                      <div className="space-y-2 min-w-0">
                        <h4 className="text-[15px] font-bold text-slate-900 truncate group-hover:text-slate-950 dark:text-white/90 dark:group-hover:text-white">
                          {subject.name}
                        </h4>
                        <div className="flex flex-wrap items-center gap-3">
                          {subject.code && (
                            <Badge
                              variant="outline"
                              className="text-[10px] font-mono border-slate-200 dark:border-white/10"
                            >
                              {subject.code}
                            </Badge>
                          )}
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Presentation className="h-3.5 w-3.5" />
                            <span>
                              {subject.weeklyLessons ?? 0} {t.weeklyShort ?? "weekly"}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <BookOpen className="h-3.5 w-3.5" />
                            <span>
                              {subject._count?.teachers ?? 0}{" "}
                              {dict?.nav?.teachers ?? "Teachers"}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="w-8 h-8" />
                    </Link>

                    <div className="absolute right-4 top-1/2 -translate-y-1/2">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-full hover:bg-slate-900/5 dark:hover:bg-white/10"
                            onClick={(e) => e.preventDefault()}
                          >
                            <MoreVertical className="h-4 w-4 text-muted-foreground" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          className="w-44 rounded-xl"
                        >
                          <DropdownMenuItem asChild>
                            <Link
                              href={`/${lang}/dashboard/subjects/${subject.id}/view`}
                              className="gap-2"
                            >
                              <Eye className="h-4 w-4" /> {t.view ?? "View Details"}
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild>
                            <Link
                              href={`/${lang}/dashboard/subjects/${subject.id}/edit`}
                              className="gap-2"
                            >
                              <Pencil className="h-4 w-4" /> {t.edit ?? "Edit"}
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteId(subject.id);
                            }}
                            className="text-destructive focus:text-destructive gap-2"
                          >
                            <Trash2 className="h-4 w-4" /> {t.delete ?? "Delete"}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="relative container max-w-7xl py-10 space-y-12">
      <div className={teacherLightWash} />
      <PageHeader
        title={dict?.nav?.subjects ?? t.title ?? "Subjects"}
        description={
          lang === "uz"
            ? "Fanlarni kafedra va kurslar bo'yicha boshqaring."
            : "Manage study subjects organized by departments and cohorts."
        }
        actions={
          <div className="flex items-center gap-3">
            <div className="relative hidden sm:block">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={dict?.common?.search ?? "Search subjects..."}
                className={cn("pl-10 w-[280px] h-11 rounded-2xl", teacherGlassInput)}
              />
            </div>
            <Button asChild className="h-11 px-5 rounded-2xl">
              <Link href={`/${lang}/dashboard/subjects/create`}>
                <Plus className="h-4 w-4 mr-2" /> {t.createTitle ?? "Add Subject"}
              </Link>
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <p className="text-sm text-muted-foreground px-1">
          {dict?.common?.loading ?? "Loading..."}
        </p>
      ) : (
        <Accordion type="single" collapsible className="space-y-4">
          {allDepts.map((dept) => (
            <AccordionItem
              key={dept}
              value={dept}
              className="border-none rounded-[32px] px-6 transition-all border border-slate-200/70 bg-white/55 backdrop-blur-xl data-[state=open]:bg-white/70 data-[state=open]:border-slate-200 dark:border-transparent dark:bg-muted/10 dark:backdrop-blur-none dark:data-[state=open]:bg-muted/20 dark:data-[state=open]:border-border/40"
            >
              <AccordionTrigger className="hover:no-underline py-7 group">
                <div className="flex items-center gap-5 text-left">
                  <div
                    className={cn(
                      "flex h-12 w-12 items-center justify-center rounded-2xl border text-muted-foreground transition-all",
                      teacherGlassChip,
                    )}
                  >
                    <LayoutGrid className="h-6 w-6" />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white/90 dark:group-hover:text-white">
                      {dept}
                    </span>
                    <span className="text-xs font-medium text-muted-foreground uppercase tracking-widest">
                      {(subjectsByDept.get(dept) ?? []).length}{" "}
                      {lang === "uz" ? "fan" : "subjects"}
                    </span>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                {renderCohortGroups(subjectsByDept.get(dept) ?? [])}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title={t.delete ?? "Delete Subject"}
        description={
          lang === "uz"
            ? "Bu amalni qaytarib bo'lmaydi. Davom etasizmi?"
            : "Are you sure? This action cannot be undone."
        }
        onConfirm={() => deleteId && deleteMutation.mutate(deleteId)}
      />
    </div>
  );
}
