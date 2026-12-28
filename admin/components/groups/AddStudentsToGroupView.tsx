"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Search } from "lucide-react";
import { toast } from "sonner";

import { cohortsApi, groupsApi, studentsApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Cohort = {
  id: string;
  code: string;
  sortOrder?: number;
};

type AssignableStudent = {
  id: string;
  fullName: string;
  studentNumber?: string | null;
  studentNo?: string | null;
  email?: string | null;
  user?: { email?: string | null } | null;
  group?: {
    id: string;
    name: string;
    cohortId?: string | null;
    cohort?: { id: string; code: string } | null;
  } | null;
};

function studentNumberOf(student: AssignableStudent) {
  return student.studentNo || student.studentNumber || "";
}

function studentCohortId(student: AssignableStudent) {
  return student.group?.cohort?.id ?? student.group?.cohortId ?? null;
}

export function AddStudentsToGroupView({
  lang,
  dict,
  groupId,
}: {
  lang: string;
  dict: any;
  groupId: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [search, setSearch] = React.useState("");
  const [cohortFilter, setCohortFilter] = React.useState("all");
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);

  const { data: group } = useQuery({
    queryKey: ["groups", groupId],
    queryFn: () => groupsApi.getById(groupId).then((r) => r.data.data),
  });

  const { data: cohorts } = useQuery({
    queryKey: ["cohorts"],
    queryFn: () =>
      cohortsApi.list({ take: 1000 }).then((r) => r.data.data as Cohort[]),
  });

  const { data: students, isLoading } = useQuery({
    queryKey: ["students", "assignable"],
    queryFn: () =>
      studentsApi
        .list({ take: 2000, skip: 0 })
        .then((r) => r.data.data as AssignableStudent[]),
  });

  const sortedCohorts = React.useMemo(
    () =>
      [...(cohorts ?? [])].sort(
        (a, b) =>
          (a.sortOrder ?? 999) - (b.sortOrder ?? 999) ||
          a.code.localeCompare(b.code),
      ),
    [cohorts],
  );

  const availableStudents = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return (students ?? [])
      .filter((student) => student.group?.id !== groupId)
      .filter((student) => {
        if (cohortFilter === "all") return true;
        if (cohortFilter === "none") return !studentCohortId(student);
        return studentCohortId(student) === cohortFilter;
      })
      .filter((student) => {
        if (!q) return true;
        return (
          student.fullName.toLowerCase().includes(q) ||
          studentNumberOf(student).toLowerCase().includes(q) ||
          (student.group?.name ?? "").toLowerCase().includes(q) ||
          (student.user?.email ?? student.email ?? "").toLowerCase().includes(q)
        );
      });
  }, [students, groupId, cohortFilter, search]);

  const addMutation = useMutation({
    mutationFn: () => groupsApi.addStudents(groupId, selectedIds),
    onSuccess: async () => {
      toast.success(dict?.groups?.addStudentsSuccess ?? "Students added to group");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["students"] }),
        queryClient.invalidateQueries({ queryKey: ["groups"] }),
        queryClient.invalidateQueries({ queryKey: ["groups", groupId] }),
      ]);
      router.push(`/${lang}/dashboard/groups/${groupId}`);
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message ||
          dict?.groups?.addStudentsError ||
          "Failed to add students",
      );
    },
  });

  const toggleStudent = (id: string, checked: boolean) => {
    setSelectedIds((current) =>
      checked ? [...current, id] : current.filter((value) => value !== id),
    );
  };

  const toggleVisible = (checked: boolean) => {
    const visibleIds = availableStudents.map((student) => student.id);
    setSelectedIds((current) => {
      if (!checked) return current.filter((id) => !visibleIds.includes(id));
      return [...new Set([...current, ...visibleIds])];
    });
  };

  const allVisibleSelected =
    availableStudents.length > 0 &&
    availableStudents.every((student) => selectedIds.includes(student.id));

  return (
    <div className="container max-w-4xl py-8 space-y-6">
      <Link
        href={`/${lang}/dashboard/groups/${groupId}`}
        className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="mr-2 h-4 w-4" />
        {dict?.groups?.backToGroup ?? "Back to group"}
      </Link>

      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          {dict?.groups?.addStudentsTitle ?? "Add students"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {group?.name ?? "..."}
          {" · "}
          {dict?.groups?.addStudentsDescription ??
            "Select students to place in this group."}
        </p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={dict?.groups?.searchStudents ?? "Search students"}
          className="h-11 rounded-xl pl-9"
        />
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground">
          {dict?.groups?.filterByCohort ?? "Cohort"}
        </p>
        <div className="flex flex-wrap gap-2">
          <FilterChip
            active={cohortFilter === "all"}
            onClick={() => setCohortFilter("all")}
            label={dict?.groups?.allCohorts ?? "All"}
          />
          {sortedCohorts.map((cohort) => (
            <FilterChip
              key={cohort.id}
              active={cohortFilter === cohort.id}
              onClick={() => setCohortFilter(cohort.id)}
              label={cohort.code}
            />
          ))}
          <FilterChip
            active={cohortFilter === "none"}
            onClick={() => setCohortFilter("none")}
            label={dict?.groups?.noCohort ?? "No cohort"}
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border/50">
        <div className="flex items-center justify-between border-b border-border/50 px-4 py-3">
          <label className="flex items-center gap-3 text-sm">
            <Checkbox
              checked={allVisibleSelected}
              onCheckedChange={(value) => toggleVisible(value === true)}
              disabled={availableStudents.length === 0}
            />
            <span className="text-muted-foreground">
              {availableStudents.length}{" "}
              {dict?.nav?.students ?? "students"}
            </span>
          </label>
          <span className="text-xs text-muted-foreground">
            {selectedIds.length} {dict?.groups?.selectedCount ?? "selected"}
          </span>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : availableStudents.length === 0 ? (
          <div className="px-4 py-16 text-center text-sm text-muted-foreground">
            {dict?.groups?.noAvailableStudents ?? "No matching students available"}
          </div>
        ) : (
          <div className="max-h-[min(32rem,60vh)] overflow-auto divide-y divide-border/40">
            {availableStudents.map((student) => {
              const checked = selectedIds.includes(student.id);
              return (
                <label
                  key={student.id}
                  className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-muted/30"
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(value) =>
                      toggleStudent(student.id, value === true)
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">
                      {student.fullName}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {studentNumberOf(student) || "—"}
                    </div>
                  </div>
                  <div className="shrink-0 text-xs text-muted-foreground">
                    {student.group?.name ??
                      dict?.students?.unassigned ??
                      "Unassigned"}
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-2">
        <Button
          variant="ghost"
          className="rounded-xl"
          onClick={() => router.push(`/${lang}/dashboard/groups/${groupId}`)}
        >
          {dict?.common?.cancel ?? "Cancel"}
        </Button>
        <Button
          className="rounded-xl"
          disabled={selectedIds.length === 0 || addMutation.isPending}
          onClick={() => addMutation.mutate()}
        >
          {addMutation.isPending && (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          )}
          {dict?.groups?.addSelected ?? "Add selected"}
        </Button>
      </div>
    </div>
  );
}

function FilterChip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border/60 text-muted-foreground hover:border-foreground/40 hover:text-foreground",
      )}
    >
      {label}
    </button>
  );
}
