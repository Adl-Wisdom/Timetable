"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CreateStudentInput, UpdateStudentInput } from "@/types/student.types";
import { cn } from "@/lib/utils";

type GroupListItem = {
  id: string;
  name: string;
  cohort?: { id: string; code: string; sortOrder?: number } | null;
};

interface StudentFormProps {
  student?: {
    id: string;
    fullName: string;
    studentNo: string | null;
    groupId: string | null;
    phone?: string | null;
    cohort?: string | null;
    status?: string | null;
    note?: string | null;
    user?: {
      email: string;
    } | null;
    group?: {
      id: string;
      name: string;
      cohort?: { id: string; code: string } | null;
    } | null;
  };
  lang: string;
  dict?: any;
  groups?: GroupListItem[];
  onSubmit: (data: CreateStudentInput | UpdateStudentInput) => Promise<void>;
}

export function StudentForm({
  student,
  lang,
  dict,
  groups = [],
  onSubmit,
}: StudentFormProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState(student?.fullName || "");
  const [email, setEmail] = useState(student?.user?.email || "");
  const [studentNo, setStudentNo] = useState(
    student?.studentNo || (student as any)?.studentNumber || "",
  );
  const [groupId, setGroupId] = useState(
    student?.groupId || student?.group?.id || "",
  );
  const [phone, setPhone] = useState(student?.phone || "");
  const [status, setStatus] = useState<any>(student?.status || "ACTIVE");
  const [note, setNote] = useState(student?.note || "");
  const [cohortFilter, setCohortFilter] = useState(
    student?.group?.cohort?.id || "all",
  );
  const [loading, setLoading] = useState(false);

  const cohorts = useMemo(() => {
    const map = new Map<string, { id: string; code: string; sortOrder: number }>();
    for (const group of groups) {
      if (!group.cohort?.id) continue;
      map.set(group.cohort.id, {
        id: group.cohort.id,
        code: group.cohort.code,
        sortOrder: group.cohort.sortOrder ?? 999,
      });
    }
    return [...map.values()].sort(
      (a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code),
    );
  }, [groups]);

  const visibleGroups = useMemo(() => {
    const filtered =
      cohortFilter === "all"
        ? groups
        : groups.filter((group) => group.cohort?.id === cohortFilter);
    return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
  }, [groups, cohortFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupId) return;
    setLoading(true);
    try {
      await onSubmit({
        fullName,
        ...(email ? { email } : {}),
        studentNo: studentNo || null,
        groupId,
        phone: phone || null,
        status,
        note: note || null,
      });
      router.push(`/${lang}/dashboard/students`);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const d = {
    common: {
      save: student ? "Save" : "Create student",
      cancel: "Cancel",
      loading: "Saving...",
      ...(dict?.common ?? {}),
    },
    students: {
      fullName: "Full name",
      email: "Email",
      studentNo: "Student number",
      phone: "Phone",
      status: "Status",
      note: "Note",
      group: "Group",
      ...(dict?.students ?? {}),
    },
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <section className="space-y-4">
        <h2 className="text-sm font-medium">Student</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label={d.students.fullName} htmlFor="fullName">
            <Input
              id="fullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className="h-11 rounded-xl"
            />
          </Field>
          <Field label={d.students.email} htmlFor="email">
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required={!student}
              placeholder="name@university.edu"
              className="h-11 rounded-xl"
            />
          </Field>
          <Field label={d.students.studentNo} htmlFor="studentNo">
            <Input
              id="studentNo"
              value={studentNo}
              onChange={(e) => setStudentNo(e.target.value)}
              className="h-11 rounded-xl"
            />
          </Field>
          <Field label={d.students.phone} htmlFor="phone">
            <Input
              id="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-11 rounded-xl"
            />
          </Field>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium">{d.students.group}</h2>
          {!groupId && (
            <span className="text-xs text-destructive">Required</span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Chip
            active={cohortFilter === "all"}
            label="All"
            onClick={() => setCohortFilter("all")}
          />
          {cohorts.map((cohort) => (
            <Chip
              key={cohort.id}
              active={cohortFilter === cohort.id}
              label={cohort.code}
              onClick={() => {
                setCohortFilter(cohort.id);
                const selected = groups.find((group) => group.id === groupId);
                if (selected?.cohort?.id && selected.cohort.id !== cohort.id) {
                  setGroupId("");
                }
              }}
            />
          ))}
        </div>

        <Select
          value={groupId}
          onValueChange={(value) => {
            setGroupId(value);
            const selected = groups.find((group) => group.id === value);
            if (selected?.cohort?.id) setCohortFilter(selected.cohort.id);
          }}
        >
          <SelectTrigger className="h-11 rounded-xl">
            <SelectValue placeholder="Select group" />
          </SelectTrigger>
          <SelectContent>
            {visibleGroups.map((group) => (
              <SelectItem key={group.id} value={group.id}>
                {group.name}
                {group.cohort?.code ? ` · ${group.cohort.code}` : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label={d.students.status} htmlFor="status">
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger id="status" className="h-11 rounded-xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="INACTIVE">Inactive</SelectItem>
              <SelectItem value="GRADUATED">Graduated</SelectItem>
              <SelectItem value="DROPPED">Dropped</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field label={d.students.note} htmlFor="note">
          <Input
            id="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="h-11 rounded-xl"
          />
        </Field>
      </section>

      <div className="flex items-center justify-end gap-2 border-t border-border/40 pt-5">
        <Button
          type="button"
          variant="ghost"
          onClick={() => router.back()}
          className="rounded-xl"
        >
          {d.common.cancel}
        </Button>
        <Button
          type="submit"
          disabled={loading || !groupId}
          className="rounded-xl"
        >
          {loading ? d.common.loading : d.common.save}
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor} className="text-xs text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}

function Chip({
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
          : "border-border/60 text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </button>
  );
}
