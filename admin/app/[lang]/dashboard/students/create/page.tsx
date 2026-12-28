"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { groupsApi, studentsApi } from "@/lib/api";
import { StudentForm } from "@/components/students/StudentForm";
import { ImportDialog } from "@/components/shared/ImportDialog";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Upload } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

export default function CreateStudentPage({
  params: { lang },
}: {
  params: { lang: string };
}) {
  const [importOpen, setImportOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data: groupsResp } = useQuery({
    queryKey: ["groups"],
    queryFn: () => groupsApi.list({ take: 2000 }),
  });

  const groups = Array.isArray(groupsResp?.data?.data)
    ? groupsResp.data.data
    : [];

  const createMutation = useMutation({
    mutationFn: studentsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
    },
  });

  const bulkImportMutation = useMutation({
    mutationFn: async (studentsData: any[]) => {
      return await Promise.allSettled(
        studentsData.map((student) => studentsApi.create(student)),
      );
    },
    onSuccess: (results) => {
      const successful = results.filter((r) => r.status === "fulfilled").length;
      const failed = results.filter((r) => r.status === "rejected").length;
      if (successful > 0) toast.success(`Imported ${successful} students`);
      if (failed > 0) toast.error(`Failed to import ${failed} students`);
      queryClient.invalidateQueries({ queryKey: ["students"] });
      setImportOpen(false);
    },
  });

  const handleImport = (data: any[]) => {
    const transformedData = data
      .map((row, idx) => {
        const fullName = row["Full Name"] || row.fullName || row.name;
        const studentNo =
          row["Student Number"] || row.studentNo || row.studentNumber;
        const groupName = row.group || row.Group;
        const email = row.email || row.Email;

        const group = groupName
          ? groups.find(
              (g: any) =>
                String(g.name).trim().toLowerCase() ===
                String(groupName).trim().toLowerCase(),
            )
          : null;

        return {
          __row: idx + 1,
          fullName,
          studentNo,
          email,
          groupId: group?.id ?? null,
          groupName: groupName ?? null,
        };
      })
      .filter((x) => {
        const ok =
          typeof x.fullName === "string" &&
          x.fullName.trim() &&
          typeof x.email === "string" &&
          x.email.trim() &&
          typeof x.groupId === "string" &&
          x.groupId;
        return Boolean(ok);
      });

    const skipped = data.length - transformedData.length;
    if (skipped > 0) {
      toast.error(
        `${skipped} rows skipped (missing fullName/email or unknown group name).`,
      );
    }
    if (transformedData.length === 0) return;
    bulkImportMutation.mutate(transformedData);
  };

  return (
    <div className="container max-w-2xl py-8 space-y-8">
      <div className="flex items-center justify-between gap-4">
        <Link
          href={`/${lang}/dashboard/students`}
          className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Students
        </Link>
        <Button
          variant="outline"
          size="sm"
          className="rounded-xl"
          onClick={() => setImportOpen(true)}
        >
          <Upload className="mr-2 h-4 w-4" />
          Import
        </Button>
      </div>

      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Add student</h1>
        <p className="text-sm text-muted-foreground">
          Enter the student details and choose a group.
        </p>
      </div>

      <StudentForm
        lang={lang}
        groups={groups}
        onSubmit={async (data) => {
          try {
            await createMutation.mutateAsync(data);
            toast.success("Student created successfully");
          } catch (error: any) {
            toast.error(
              error?.response?.data?.message || "Failed to create student",
            );
            throw error;
          }
        }}
      />

      <ImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onImport={handleImport}
        title="Bulk import"
        description="Upload a CSV or XLSX file to add multiple students."
        templateColumns={["Full Name", "Student Number", "Group", "Email"]}
        isGroupedColumns={false}
      />
    </div>
  );
}
