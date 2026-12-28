"use client";

import { useState } from "react";
import Link from "next/link";
import { Teacher } from "@/types/teacher.types";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/shared/DataTable";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { 
  MoreVertical, 
  User, 
  Mail, 
  Phone, 
  BookOpen, 
  Building2, 
  Eye, 
  Pencil, 
  Trash2, 
  KeyRound,
  ShieldCheck
} from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { teachersApi } from "@/lib/api";
import { ColumnDef } from "@tanstack/react-table";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

interface TeacherTableProps {
  teachers: Teacher[];
  lang: string;
  dict: any;
}

export function TeacherTable({ teachers, lang, dict }: TeacherTableProps) {
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const deleteMutation = useMutation({
    mutationFn: (id: string) => teachersApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teachers"] });
      setDeleteId(null);
      toast.success("Teacher removed from system");
    },
  });

  const resendCredentialsMutation = useMutation({
    mutationFn: (id: string) => teachersApi.resendCredentials(id),
    onSuccess: () => toast.success("Credentials resent"),
  });

  const columns: ColumnDef<Teacher>[] = [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          className="border-slate-300 data-[state=checked]:bg-primary data-[state=checked]:border-primary dark:border-white/20"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          className="border-slate-300 data-[state=checked]:bg-primary data-[state=checked]:border-primary dark:border-white/20"
        />
      ),
    },
    {
      accessorKey: "fullName",
      header: () => (
        <div className="flex items-center gap-2">
          <User className="h-3.5 w-3.5 text-muted-foreground/50" />
          <span>{dict.teachers.fullName}</span>
        </div>
      ),
      cell: ({ row }) => {
        const name = row.getValue("fullName") as string;
        const staffNo = row.original.staffNo;
        return (
          <div className="flex items-center gap-3 group">
            <Avatar className="h-9 w-9 rounded-full border border-slate-200 bg-white/80 transition-transform group-hover:scale-105 dark:border-white/10 dark:bg-gradient-to-br dark:from-white/5 dark:to-transparent">
              <AvatarFallback className="bg-transparent text-muted-foreground">
                <User className="h-4 w-4" />
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col">
              <span className="font-bold text-slate-900 tracking-tight leading-none mb-1 dark:text-white/90">{name}</span>
              <span className="text-[10px] text-muted-foreground/50 font-mono uppercase tracking-tighter">
                {staffNo ? `Staff ID: ${staffNo}` : "Faculty Member"}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "email",
      header: "Contact",
      cell: ({ row }) => (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-muted-foreground/80 hover:text-foreground transition-colors cursor-default dark:hover:text-white">
            <Mail className="h-3 w-3 text-primary/40" />
            <span className="text-xs truncate max-w-[150px]">{row.getValue("email") || "—"}</span>
          </div>
          {row.original.phone && (
            <div className="flex items-center gap-1.5 text-muted-foreground/40 text-[10px]">
              <Phone className="h-2.5 w-2.5" />
              <span>{row.original.phone}</span>
            </div>
          )}
        </div>
      ),
    },
    {
      id: "department",
      header: "Department",
      cell: ({ row }) => {
        const departments = row.original.departments ?? [];
        const dept =
          departments.map((item: { name: string }) => item.name).join(", ") ||
          row.original.department?.name;
        return (
          <div className="flex items-center gap-2 text-slate-700 dark:text-white/70">
            <Building2 className="h-3.5 w-3.5 text-muted-foreground/40" />
            <span className="text-xs font-medium">{dept || "General Faculty"}</span>
          </div>
        );
      },
    },
    {
      id: "subjects",
      header: "Expertise",
      cell: ({ row }) => {
        const subjects = row.original.subjects ?? [];
        return (
          <div className="flex flex-wrap gap-1.5 max-w-[200px]">
            {subjects.length > 0 ? (
              subjects.slice(0, 1).map((s) => (
                <div key={s.id} className="inline-flex items-center px-2 py-0.5 rounded-lg border border-slate-200 bg-white/80 text-[10px] font-bold text-slate-800 dark:border-white/10 dark:bg-white/5 dark:text-primary/80">
                  <BookOpen className="h-2.5 w-2.5 mr-1 text-primary/40" />
                  {s.name}
                </div>
              ))
            ) : (
              <span className="text-[10px] text-muted-foreground/30 italic">No subjects</span>
            )}
            {subjects.length > 1 && (
              <span className="text-[9px] text-muted-foreground/40 self-center font-bold">+{subjects.length - 1} MORE</span>
            )}
          </div>
        );
      },
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => {
        const teacher = row.original;
        return (
          <div className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:bg-slate-900/5 hover:text-foreground rounded-xl transition-all dark:hover:bg-white/5 dark:hover:text-white">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 p-1.5 rounded-2xl border-slate-200 bg-white/90 shadow-xl backdrop-blur-2xl dark:border-white/10 dark:bg-zinc-950/90 dark:shadow-2xl">
                <DropdownMenuItem asChild className="rounded-xl cursor-pointer py-2.5 focus:bg-slate-100 dark:focus:bg-white/5">
                  <Link href={`/${lang}/dashboard/teachers/${teacher.id}/view`} className="flex items-center w-full">
                    <Eye className="mr-2.5 h-4 w-4 text-blue-400" />
                    <span className="text-sm font-medium">View Profile</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="rounded-xl cursor-pointer py-2.5 focus:bg-slate-100 dark:focus:bg-white/5">
                  <Link href={`/${lang}/dashboard/teachers/${teacher.id}`} className="flex items-center w-full">
                    <Pencil className="mr-2.5 h-4 w-4 text-amber-400" />
                    <span className="text-sm font-medium">Edit Details</span>
                  </Link>
                </DropdownMenuItem>
                {teacher.user?.email && (
                  <>
                    <DropdownMenuSeparator className="bg-slate-200 dark:bg-white/5" />
                    <DropdownMenuItem 
                      disabled={resendCredentialsMutation.isPending}
                      onClick={() => resendCredentialsMutation.mutate(teacher.id)}
                      className="rounded-xl cursor-pointer py-2.5 focus:bg-slate-100 dark:focus:bg-white/5"
                    >
                      <KeyRound className="mr-2.5 h-4 w-4 text-emerald-400" />
                      <span className="text-sm font-medium">Resend Access</span>
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator className="my-1.5 bg-slate-200 dark:bg-white/5" />
                <DropdownMenuItem 
                  onClick={() => setDeleteId(teacher.id)}
                  className="rounded-xl cursor-pointer py-2.5 text-red-400 focus:text-red-400 focus:bg-red-400/10"
                >
                  <Trash2 className="mr-2.5 h-4 w-4" />
                  <span className="text-sm font-medium">Remove Teacher</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
  ];

  return (
    <>
      <div>
        <DataTable
          data={teachers}
          columns={columns}
          initialColumnVisibility={{
            phone: false,
            telegram: false,
            note: false,
            createdAt: false,
            updatedAt: false,
            staffNo: false,
          }}
        />
      </div>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Remove Instructor"
        description="Are you sure you want to remove this teacher? This will revoke their access to all assigned groups."
        onConfirm={() => deleteId && deleteMutation.mutate(deleteId)}
        confirmLabel="Remove Teacher"
        cancelLabel="Cancel"
      />
    </>
  );
}