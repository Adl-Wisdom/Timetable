"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Briefcase,
  Eye,
  EyeOff,
  GraduationCap,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";

import { adminUsersApi, authApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  teacherGlassCard,
  teacherGlassChip,
  teacherGlassInput,
  teacherLightWash,
} from "@/components/teachers/teacherGlass";

type AssignableRole = "ADMIN" | "MANAGER" | "TEACHER";
type PanelRole = "SUPER_ADMIN" | AssignableRole | "STAFF";

type PanelUserRow = {
  id: string;
  email: string;
  role: PanelRole;
  fullName: string | null;
  staffNo: string | null;
  teacherId: string | null;
  lastLoginAt: string | null;
  createdAt: string;
};

const ROLE_OPTIONS: Array<{
  value: AssignableRole;
  labelKey: string;
  fallbackLabel: string;
  descKey: string;
  fallbackDesc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    value: "ADMIN",
    labelKey: "roleAdmin",
    fallbackLabel: "Admin",
    descKey: "roleAdminDesc",
    fallbackDesc: "Full timetable, academic data, and API keys access",
    icon: Shield,
  },
  {
    value: "MANAGER",
    labelKey: "roleManager",
    fallbackLabel: "Manager",
    descKey: "roleManagerDesc",
    fallbackDesc: "Manage schedules, students, teachers, attendance & grades",
    icon: Briefcase,
  },
  {
    value: "TEACHER",
    labelKey: "roleTeacher",
    fallbackLabel: "Teacher",
    descKey: "roleTeacherDesc",
    fallbackDesc: "Panel login for timetable, attendance, and grades",
    icon: GraduationCap,
  },
];

function generateStrongPassword() {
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

function formatDate(value: string | null, lang: string) {
  if (!value) return "—";
  return new Date(value).toLocaleString(lang === "uz" ? "uz-UZ" : "en-GB");
}

function roleBadgeClass(role: PanelRole) {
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
  const queryClient = useQueryClient();
  const [currentUser, setCurrentUser] = React.useState<any>(null);

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [fullName, setFullName] = React.useState("");
  const [role, setRole] = React.useState<AssignableRole>("ADMIN");
  const [search, setSearch] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState<"ALL" | PanelRole>("ALL");

  React.useEffect(() => {
    setCurrentUser(authApi.getStoredUser());
  }, []);

  const isSuperAdmin = currentUser?.role === "SUPER_ADMIN";

  const { data: users, isLoading } = useQuery({
    queryKey: ["admin-users"],
    enabled: isSuperAdmin,
    queryFn: () => adminUsersApi.list().then((r) => r.data.data as PanelUserRow[]),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      adminUsersApi.create({
        email: email.trim(),
        password: password.trim(),
        role,
        ...(fullName.trim() ? { fullName: fullName.trim() } : {}),
      }),
    onSuccess: async () => {
      toast.success(t.createSuccess ?? "User created successfully");
      setEmail("");
      setPassword("");
      setFullName("");
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message ||
          t.createError ||
          "Failed to create user",
      );
    },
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
    mutationFn: (id: string) => adminUsersApi.remove(id),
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

  const roleLabel = (r: PanelRole) => {
    if (r === "SUPER_ADMIN") return t.roleSuperAdmin ?? "Super Admin";
    if (r === "ADMIN") return t.roleAdmin ?? "Admin";
    if (r === "MANAGER") return t.roleManager ?? "Manager";
    if (r === "TEACHER") return t.roleTeacher ?? "Teacher";
    return r;
  };

  const filteredUsers = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return (users ?? []).filter((u) => {
      if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        (u.fullName ?? "").toLowerCase().includes(q)
      );
    });
  }, [users, search, roleFilter]);

  if (currentUser && !isSuperAdmin) {
    return (
      <div className="relative container max-w-3xl py-12">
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

  return (
    <div className="relative container max-w-5xl py-10 space-y-8">
      <div className={teacherLightWash} />

      <div className="space-y-2 px-1">
        <div className="inline-flex items-center gap-2 rounded-full border border-violet-200/80 bg-violet-50 px-3 py-1 text-xs font-medium text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300">
          <ShieldCheck className="h-3.5 w-3.5" />
          {t.superAdminBadge ?? "Super Admin"}
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white/90">
          {t.title ?? "Users & Roles"}
        </h1>
        <p className="text-sm text-muted-foreground max-w-2xl">
          {t.description ??
            "Add administrators, managers, and teachers who can sign in to the timetable panel and assign their roles."}
        </p>
      </div>

      {/* Create User Form */}
      <section className={cn(teacherGlassCard, "p-6 md:p-8 space-y-6")}>
        <div className="flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-primary" />
          <h2 className="text-lg font-semibold">
            {t.createTitle ?? "Add panel user"}
          </h2>
        </div>

        {/* Role Selector */}
        <div className="space-y-2.5">
          <Label>{t.selectRole ?? "Select role"}</Label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {ROLE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const selected = role === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRole(opt.value)}
                  className={cn(
                    "flex flex-col items-start gap-1.5 rounded-2xl border p-4 text-left transition-all",
                    selected
                      ? "border-primary bg-primary/5 ring-2 ring-primary/20 dark:bg-primary/10"
                      : "border-slate-200/80 bg-white/60 hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/20",
                  )}
                >
                  <div className="flex items-center gap-2">
                    <Icon
                      className={cn(
                        "h-4 w-4",
                        selected ? "text-primary" : "text-muted-foreground",
                      )}
                    />
                    <span className="font-semibold text-sm">
                      {t[opt.labelKey] ?? opt.fallbackLabel}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {t[opt.descKey] ?? opt.fallbackDesc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Credentials Inputs */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="new-user-email">{t.email ?? "Email"}</Label>
            <Input
              id="new-user-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@university.edu"
              className={cn("h-11 rounded-2xl", teacherGlassInput)}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="new-user-password">
                {t.password ?? "Password"}
              </Label>
              <button
                type="button"
                onClick={() => {
                  setPassword(generateStrongPassword());
                  setShowPassword(true);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <RefreshCw className="h-3 w-3" />
                {t.generatePassword ?? "Generate"}
              </button>
            </div>
            <div className="relative">
              <Input
                id="new-user-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.passwordPlaceholder ?? "Minimum 6 characters"}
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
        </div>

        {role === "TEACHER" ? (
          <div className="space-y-2">
            <Label htmlFor="new-user-fullname">
              {t.fullNameOptional ?? "Full name (optional, links teacher profile)"}
            </Label>
            <Input
              id="new-user-fullname"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={t.fullNamePlaceholder ?? "e.g. Ali Karimov"}
              className={cn("h-11 rounded-2xl", teacherGlassInput)}
            />
          </div>
        ) : null}

        <Button
          className="rounded-2xl h-11 px-6"
          disabled={
            !email.trim() ||
            password.trim().length < 6 ||
            createMutation.isPending
          }
          onClick={() => createMutation.mutate()}
        >
          <UserPlus className="h-4 w-4 mr-2" />
          {t.createButton ?? "Create account"}
        </Button>
      </section>

      {/* Users List */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-1">
          <h2 className="text-lg font-semibold">
            {t.listTitle ?? "Panel accounts"}{" "}
            <span className="text-sm font-normal text-muted-foreground">
              ({filteredUsers.length})
            </span>
          </h2>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={dict?.common?.search ?? "Search"}
              className={cn("h-10 rounded-full pl-9", teacherGlassInput)}
            />
          </div>
        </div>

        {/* Role filter chips */}
        <div className="flex flex-wrap gap-2 px-1">
          {(["ALL", "SUPER_ADMIN", "ADMIN", "MANAGER", "TEACHER"] as const).map(
            (r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  roleFilter === r
                    ? "border-primary bg-primary text-primary-foreground"
                    : teacherGlassChip,
                )}
              >
                {r === "ALL" ? (t.filterAll ?? "All") : roleLabel(r)}
              </button>
            ),
          )}
        </div>

        {isLoading ? (
          <p className="px-1 text-sm text-muted-foreground">
            {dict?.common?.loading ?? "Loading..."}
          </p>
        ) : !filteredUsers.length ? (
          <p className="px-1 text-sm text-muted-foreground">
            {t.empty ?? "No users found."}
          </p>
        ) : (
          <div className="space-y-3">
            {filteredUsers.map((u) => {
              const isLocked =
                u.role === "SUPER_ADMIN" || u.id === currentUser?.id;
              return (
                <div
                  key={u.id}
                  className={cn(
                    teacherGlassCard,
                    "p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between",
                  )}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-slate-900 dark:text-white/90 truncate">
                        {u.email}
                      </p>
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-xs font-medium",
                          roleBadgeClass(u.role),
                        )}
                      >
                        {roleLabel(u.role)}
                      </span>
                    </div>
                    {u.fullName ? (
                      <p className="text-sm text-muted-foreground">
                        {u.fullName}
                        {u.staffNo ? ` · ${u.staffNo}` : ""}
                      </p>
                    ) : null}
                    <p className="text-xs text-muted-foreground">
                      {t.lastLogin ?? "Last login"}:{" "}
                      {formatDate(u.lastLoginAt, lang)}
                    </p>
                  </div>

                  {!isLocked ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        aria-label="Change role"
                        value={
                          u.role === "ADMIN" ||
                          u.role === "MANAGER" ||
                          u.role === "TEACHER"
                            ? u.role
                            : "TEACHER"
                        }
                        disabled={updateRoleMutation.isPending}
                        onChange={(e) =>
                          updateRoleMutation.mutate({
                            id: u.id,
                            newRole: e.target.value as AssignableRole,
                          })
                        }
                        className={cn(
                          "h-9 rounded-xl border px-3 text-xs font-medium bg-white/80 dark:bg-zinc-900/80 border-slate-200 dark:border-white/10",
                        )}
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
                        variant="outline"
                        size="icon"
                        className="h-9 w-9 rounded-xl text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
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
                  ) : (
                    <span className="text-xs text-muted-foreground italic">
                      {t.envManaged ?? "Managed via environment"}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
