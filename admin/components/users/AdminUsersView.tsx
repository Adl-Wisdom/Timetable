"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ExternalLink,
  GraduationCap,
  Mail,
  Plus,
  Search,
  Shield,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { adminUsersApi, authApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  teacherGlassCard,
  teacherGlassInput,
  teacherLightWash,
} from "@/components/teachers/teacherGlass";

type AssignableRole = "ADMIN" | "MANAGER" | "TEACHER";
type AdminTabRole = "SUPER_ADMIN" | "ADMIN" | "MANAGER";

type AdminUserRow = {
  id: string;
  email: string;
  role: AdminTabRole;
  lastLoginAt: string | null;
  createdAt: string;
};

type TeacherUserRow = {
  id: string;
  fullName: string;
  staffNo: string | null;
  email: string | null;
  phone: string | null;
  departments: Array<{ id: string; name: string }>;
  subjects: Array<{ id: string; name: string }>;
  createdAt: string;
  userId: string | null;
  role: string;
  hasLogin: boolean;
  lastLoginAt: string | null;
  credentialsSentAt: string | null;
};

type UsersListResponse = {
  admins: AdminUserRow[];
  teachers: TeacherUserRow[];
};

function formatDate(value: string | null, lang: string) {
  if (!value) return "—";
  return new Date(value).toLocaleString(lang === "uz" ? "uz-UZ" : "en-GB");
}

function roleBadgeClass(role: string) {
  switch (role) {
    case "SUPER_ADMIN":
      return "bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30";
    case "ADMIN":
      return "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30";
    case "MANAGER":
      return "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30";
    case "TEACHER":
      return "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-white/10 dark:text-white/70 dark:border-white/15";
  }
}

export function AdminUsersView({ lang, dict }: { lang: string; dict: any }) {
  const t = dict?.users ?? {};
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const initialTab =
    searchParams.get("tab") === "teachers" ? "teachers" : "admins";
  const [tab, setTab] = React.useState<"admins" | "teachers">(initialTab);
  const [search, setSearch] = React.useState("");
  const [currentUser, setCurrentUser] = React.useState<any>(null);

  React.useEffect(() => {
    setCurrentUser(authApi.getStoredUser());
  }, []);

  const isSuperAdmin = currentUser?.role === "SUPER_ADMIN";

  const { data, isLoading } = useQuery({
    queryKey: ["admin-users"],
    enabled: isSuperAdmin,
    queryFn: () =>
      adminUsersApi.list().then((r) => r.data.data as UsersListResponse),
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ id, newRole }: { id: string; newRole: AssignableRole }) =>
      adminUsersApi.update(id, { role: newRole }),
    onSuccess: async () => {
      toast.success(t.updateSuccess ?? "Role updated");
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message || t.updateError || "Failed to update role",
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (userId: string) => adminUsersApi.remove(userId),
    onSuccess: async () => {
      toast.success(t.deleteSuccess ?? "User removed");
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message || t.deleteError || "Failed to remove user",
      );
    },
  });

  const resendMutation = useMutation({
    mutationFn: (userId: string) => adminUsersApi.resendCredentials(userId),
    onSuccess: async (res) => {
      const payload = res.data?.data;
      if (payload?.emailSent) {
        toast.success(
          lang === "uz"
            ? `Yangi vaqtinchalik parol ${payload.email} ga yuborildi`
            : `New temporary password emailed to ${payload.email}`,
        );
      } else {
        toast.warning(
          lang === "uz"
            ? `Email yuborilmadi (${payload?.emailError || "Resend"}). Yangi vaqtinchalik parol: ${payload?.temporaryPassword || ""}`
            : `Email not sent (${payload?.emailError || "Resend"}). Temp password: ${payload?.temporaryPassword || ""}`,
          { duration: 12000 },
        );
      }
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message ||
          (lang === "uz" ? "Email yuborib bo'lmadi" : "Failed to send credentials"),
      );
    },
  });

  const roleLabel = (r: string) => {
    if (r === "SUPER_ADMIN") return t.roleSuperAdmin ?? "Super Admin";
    if (r === "ADMIN") return t.roleAdmin ?? "Admin";
    if (r === "MANAGER") return t.roleManager ?? "Manager";
    if (r === "TEACHER") return t.roleTeacher ?? "Teacher";
    return r;
  };

  const admins = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.admins ?? []).filter(
      (u) => !q || u.email.toLowerCase().includes(q) || u.role.toLowerCase().includes(q),
    );
  }, [data?.admins, search]);

  const teachers = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.teachers ?? []).filter((row) => {
      if (!q) return true;
      return (
        row.fullName.toLowerCase().includes(q) ||
        (row.email ?? "").toLowerCase().includes(q) ||
        (row.staffNo ?? "").toLowerCase().includes(q)
      );
    });
  }, [data?.teachers, search]);

  if (currentUser && !isSuperAdmin) {
    return (
      <div className="relative w-full max-w-3xl py-4">
        <div className={teacherLightWash} />
        <div className={cn(teacherGlassCard, "p-8 text-center space-y-3")}>
          <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto" />
          <h1 className="text-xl font-semibold">
            {t.superAdminOnlyTitle ?? "Super Admin access required"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t.superAdminOnlyDesc ??
              "Only the Super Admin can add or manage panel administrators, managers, and teachers."}
          </p>
        </div>
      </div>
    );
  }

  const createHref =
    tab === "teachers"
      ? `/${lang}/dashboard/users/create?role=TEACHER`
      : `/${lang}/dashboard/users/create?role=ADMIN`;

  return (
    <div className="relative w-full space-y-5">
      <div className={teacherLightWash} />

      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white/90">
            {t.title ?? "Users & Roles"}
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            {t.description ??
              "Manage administrators, managers, and teachers in one place."}
          </p>
        </div>

        <Link href={createHref}>
          <Button className="rounded-2xl h-11 px-5">
            <Plus className="h-4 w-4 mr-2" />
            {tab === "teachers"
              ? (t.addTeacherButton ?? "Add teacher")
              : (t.addUserButton ?? "Add user")}
          </Button>
        </Link>
      </div>

      {/* Tabs + Search */}
      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as "admins" | "teachers")}
        className="space-y-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList className="rounded-2xl p-1 h-11">
            <TabsTrigger value="admins" className="rounded-xl px-4 gap-2">
              <Shield className="h-4 w-4" />
              <span>{t.tabAdmins ?? "Admins"}</span>
              <span className="ml-1 rounded-full bg-background/80 px-2 py-0.5 text-xs">
                {data?.admins?.length ?? 0}
              </span>
            </TabsTrigger>
            <TabsTrigger value="teachers" className="rounded-xl px-4 gap-2">
              <GraduationCap className="h-4 w-4" />
              <span>{t.tabTeachers ?? "Teachers"}</span>
              <span className="ml-1 rounded-full bg-background/80 px-2 py-0.5 text-xs">
                {data?.teachers?.length ?? 0}
              </span>
            </TabsTrigger>
          </TabsList>

          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={dict?.common?.search ?? "Search"}
              className={cn("h-10 rounded-2xl pl-9", teacherGlassInput)}
            />
          </div>
        </div>

        {/* Admins Tab Table */}
        <TabsContent value="admins">
          <div className={cn(teacherGlassCard, "overflow-hidden")}>
            {isLoading ? (
              <div className="p-8 text-sm text-muted-foreground">
                {dict?.common?.loading ?? "Loading..."}
              </div>
            ) : !admins.length ? (
              <div className="p-8 text-sm text-muted-foreground">
                {t.empty ?? "No users found."}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-6">{t.email ?? "Email"}</TableHead>
                    <TableHead>{t.roleColumn ?? "Role"}</TableHead>
                    <TableHead>{t.lastLogin ?? "Last login"}</TableHead>
                    <TableHead>{t.createdAt ?? "Created"}</TableHead>
                    <TableHead className="text-right pr-6">
                      {dict?.common?.actions ?? "Actions"}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {admins.map((u) => {
                    const isLocked =
                      u.role === "SUPER_ADMIN" || u.id === currentUser?.id;
                    return (
                      <TableRow key={u.id}>
                        <TableCell className="pl-6 font-medium">
                          {u.email}
                        </TableCell>
                        <TableCell>
                          <span
                            className={cn(
                              "inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium",
                              roleBadgeClass(u.role),
                            )}
                          >
                            {roleLabel(u.role)}
                          </span>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-xs">
                          {formatDate(u.lastLoginAt, lang)}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-xs">
                          {formatDate(u.createdAt, lang)}
                        </TableCell>
                        <TableCell className="text-right pr-6">
                          {isLocked ? (
                            <span className="text-xs text-muted-foreground italic">
                              {t.envManaged ?? "Managed via env"}
                            </span>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              <select
                                aria-label="Change role"
                                value={u.role}
                                disabled={updateRoleMutation.isPending}
                                onChange={(e) =>
                                  updateRoleMutation.mutate({
                                    id: u.id,
                                    newRole: e.target.value as AssignableRole,
                                  })
                                }
                                className="h-8 rounded-lg border px-2.5 text-xs font-medium bg-background border-border"
                              >
                                <option value="ADMIN">
                                  {t.roleAdmin ?? "Admin"}
                                </option>
                                <option value="MANAGER">
                                  {t.roleManager ?? "Manager"}
                                </option>
                                <option value="TEACHER">
                                  {t.roleTeacher ?? "Teacher"}
                                </option>
                              </select>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-lg text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                                disabled={deleteMutation.isPending}
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      t.deleteConfirm ??
                                        `Remove ${u.email} from the panel?`,
                                    )
                                  ) {
                                    deleteMutation.mutate(u.id);
                                  }
                                }}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </div>
        </TabsContent>

        {/* Teachers Tab Table (Single source of truth: Teacher table) */}
        <TabsContent value="teachers">
          <div className={cn(teacherGlassCard, "overflow-hidden")}>
            {isLoading ? (
              <div className="p-8 text-sm text-muted-foreground">
                {dict?.common?.loading ?? "Loading..."}
              </div>
            ) : !teachers.length ? (
              <div className="p-8 text-sm text-muted-foreground">
                {t.emptyTeachers ?? "No teachers found."}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-6">
                      {t.teacherColumn ?? "Teacher"}
                    </TableHead>
                    <TableHead>{t.email ?? "Email"}</TableHead>
                    <TableHead>{t.departmentColumn ?? "Department"}</TableHead>
                    <TableHead>{t.loginStatusColumn ?? "Panel login"}</TableHead>
                    <TableHead>{t.lastLogin ?? "Last login"}</TableHead>
                    <TableHead className="text-right pr-6">
                      {dict?.common?.actions ?? "Actions"}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teachers.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="pl-6">
                        <div className="font-medium">{row.fullName}</div>
                        {row.staffNo ? (
                          <div className="text-xs text-muted-foreground font-mono">
                            {row.staffNo}
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {row.email ?? "—"}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {row.departments.length
                          ? row.departments.map((d) => d.name).join(", ")
                          : "—"}
                      </TableCell>
                      <TableCell>
                        <span
                          className={cn(
                            "inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium",
                            row.hasLogin
                              ? "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30"
                              : "bg-slate-100 text-slate-600 border-slate-200 dark:bg-white/5 dark:text-white/50 dark:border-white/10",
                          )}
                        >
                          {row.hasLogin
                            ? (t.loginActive ?? "Active")
                            : (t.loginNone ?? "No login")}
                        </span>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-xs">
                        {formatDate(row.lastLoginAt, lang)}
                      </TableCell>
                      <TableCell className="text-right pr-6">
                        <div className="inline-flex items-center gap-1">
                          <Link href={`/${lang}/dashboard/teachers/${row.id}/view`}>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg"
                              title={t.viewTeacher ?? "Open teacher profile"}
                            >
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                          </Link>
                          {row.userId ? (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-lg"
                                disabled={resendMutation.isPending}
                                title={
                                  lang === "uz"
                                    ? "Vaqtinchalik parolni emailga qayta yuborish"
                                    : "Resend temporary password via email"
                                }
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      lang === "uz"
                                        ? `${row.fullName} uchun yangi vaqtinchalik parol yaratib emailga yuborilsinmi?`
                                        : `Generate a new temporary password and email it to ${row.fullName}?`,
                                    )
                                  ) {
                                    resendMutation.mutate(row.userId!);
                                  }
                                }}
                              >
                                <Mail className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-lg text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                                disabled={deleteMutation.isPending}
                                title={t.revokeLogin ?? "Remove panel login"}
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      t.deleteTeacherLoginConfirm ??
                                        `Remove panel login for ${row.fullName}? (Teacher profile will be kept.)`,
                                    )
                                  ) {
                                    deleteMutation.mutate(row.userId!);
                                  }
                                }}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
