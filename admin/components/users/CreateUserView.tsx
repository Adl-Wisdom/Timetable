"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Briefcase,
  Eye,
  EyeOff,
  GraduationCap,
  RefreshCw,
  Shield,
  ShieldAlert,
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
  teacherGlassInput,
  teacherLightWash,
} from "@/components/teachers/teacherGlass";

type AssignableRole = "ADMIN" | "MANAGER" | "TEACHER";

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
    fallbackDesc: "Creates teacher profile + panel login in one place",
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

export function CreateUserView({ lang, dict }: { lang: string; dict: any }) {
  const t = dict?.users ?? {};
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const initialRoleParam = (searchParams.get("role") || "").toUpperCase();
  const initialRole: AssignableRole =
    initialRoleParam === "TEACHER" ||
    initialRoleParam === "MANAGER" ||
    initialRoleParam === "ADMIN"
      ? initialRoleParam
      : "ADMIN";

  const [currentUser, setCurrentUser] = React.useState<any>(null);
  const [role, setRole] = React.useState<AssignableRole>(initialRole);
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [fullName, setFullName] = React.useState("");
  const [staffNo, setStaffNo] = React.useState("");
  const [phone, setPhone] = React.useState("");

  React.useEffect(() => {
    setCurrentUser(authApi.getStoredUser());
  }, []);

  const isSuperAdmin = currentUser?.role === "SUPER_ADMIN";

  const createMutation = useMutation({
    mutationFn: () =>
      adminUsersApi.create({
        email: email.trim(),
        password: password.trim(),
        role,
        ...(role === "TEACHER"
          ? {
              fullName: fullName.trim(),
              ...(staffNo.trim() ? { staffNo: staffNo.trim() } : {}),
              ...(phone.trim() ? { phone: phone.trim() } : {}),
            }
          : {}),
      }),
    onSuccess: async () => {
      toast.success(t.createSuccess ?? "User created successfully");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
        queryClient.invalidateQueries({ queryKey: ["teachers"] }),
      ]);
      const targetTab = role === "TEACHER" ? "teachers" : "admins";
      router.push(`/${lang}/dashboard/users?tab=${targetTab}`);
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message ||
          t.createError ||
          "Failed to create user",
      );
    },
  });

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

  const canSubmit =
    email.trim().includes("@") &&
    password.trim().length >= 6 &&
    (role !== "TEACHER" || fullName.trim().length > 0) &&
    !createMutation.isPending;

  return (
    <div className="relative container max-w-3xl py-10 space-y-6">
      <div className={teacherLightWash} />

      <div className="space-y-2 px-1">
        <Link
          href={`/${lang}/dashboard/users${role === "TEACHER" ? "?tab=teachers" : ""}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          {dict?.common?.back ?? "Back"}
        </Link>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white/90">
          {t.createTitle ?? "Add panel user"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t.createDescription ??
            "Choose a role and set login credentials. Teachers are automatically added to the Teachers table."}
        </p>
      </div>

      <section className={cn(teacherGlassCard, "p-6 md:p-8 space-y-6")}>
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

        {/* Teacher-specific fields */}
        {role === "TEACHER" ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="teacher-fullname">
                {t.fullNameRequired ?? "Full name"} *
              </Label>
              <Input
                id="teacher-fullname"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t.fullNamePlaceholder ?? "e.g. Ali Karimov"}
                className={cn("h-11 rounded-2xl", teacherGlassInput)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="teacher-staffno">
                {t.staffNoOptional ?? "Staff number (optional)"}
              </Label>
              <Input
                id="teacher-staffno"
                value={staffNo}
                onChange={(e) => setStaffNo(e.target.value)}
                placeholder="e.g. T0042"
                className={cn("h-11 rounded-2xl", teacherGlassInput)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="teacher-phone">
                {t.phoneOptional ?? "Phone (optional)"}
              </Label>
              <Input
                id="teacher-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+998 90 123 45 67"
                className={cn("h-11 rounded-2xl", teacherGlassInput)}
              />
            </div>
          </div>
        ) : null}

        {/* Login credentials */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="new-user-email">{t.email ?? "Email"} *</Label>
            <Input
              id="new-user-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@university.edu"
              className={cn("h-11 rounded-2xl", teacherGlassInput)}
              required
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="new-user-password">
                {t.password ?? "Password"} *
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
                required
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

        <div className="flex items-center justify-end gap-3 pt-2">
          <Link href={`/${lang}/dashboard/users`}>
            <Button type="button" variant="outline" className="rounded-2xl h-11">
              {dict?.common?.cancel ?? "Cancel"}
            </Button>
          </Link>
          <Button
            className="rounded-2xl h-11 px-6"
            disabled={!canSubmit}
            onClick={() => createMutation.mutate()}
          >
            <UserPlus className="h-4 w-4 mr-2" />
            {t.createButton ?? "Create account"}
          </Button>
        </div>
      </section>
    </div>
  );
}
