"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Eye, EyeOff, KeyRound, Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { authApi } from "@/lib/api";
import axios from "@/lib/axios";
import { getOptionalUserAppUrl } from "@/lib/env";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface ProtectedRouteProps {
  children: React.ReactNode;
  lang: string;
}

export function ProtectedRoute({ children, lang }: ProtectedRouteProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isValidating, setIsValidating] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [mustChangePassword, setMustChangePassword] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  useEffect(() => {
    const validateAuth = async () => {
      const token = authApi.getStoredToken();

      if (!token) {
        router.push(`/${lang}/login?from=${encodeURIComponent(pathname)}`);
        return;
      }

      try {
        const res = await axios.get("/api/admin/verify");
        const verifiedUser = res.data?.data?.user;
        if (verifiedUser && typeof window !== "undefined") {
          localStorage.setItem("user", JSON.stringify(verifiedUser));
          setMustChangePassword(Boolean(verifiedUser.mustChangePassword));
        }
        setIsAuthenticated(true);
      } catch (error: any) {
        const status = error?.response?.status;

        if (status === 403 && typeof window !== "undefined") {
          const userAppUrl = getOptionalUserAppUrl();
          const target = userAppUrl ? `${userAppUrl}/chat` : "/chat";
          window.location.href = target;
          return;
        }

        console.error("Authentication failed:", error);
        authApi.logout();
        router.push(
          `/${lang}/login?from=${encodeURIComponent(pathname)}&error=session_expired`,
        );
      } finally {
        setIsValidating(false);
      }
    };

    validateAuth();
  }, [router, lang, pathname]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");

    const pwd = newPassword.trim();
    if (pwd.length < 6) {
      setPasswordError(
        lang === "uz"
          ? "Yangi parol kamida 6 ta belgidan iborat bo'lishi kerak"
          : "New password must be at least 6 characters",
      );
      return;
    }
    if (pwd !== confirmPassword.trim()) {
      setPasswordError(
        lang === "uz"
          ? "Parollar bir-biriga mos kelmadi"
          : "Passwords do not match",
      );
      return;
    }

    setSavingPassword(true);
    try {
      const res = await authApi.changePassword({ newPassword: pwd });
      const updatedUser = res.data?.data?.user;
      if (updatedUser && typeof window !== "undefined") {
        localStorage.setItem("user", JSON.stringify(updatedUser));
      }
      setMustChangePassword(false);
      setNewPassword("");
      setConfirmPassword("");
      toast.success(
        lang === "uz"
          ? "Yangi parol muvaffaqiyatli saqlandi"
          : "Password updated successfully",
      );
    } catch (err: any) {
      setPasswordError(
        err?.response?.data?.message ||
          (lang === "uz"
            ? "Parolni yangilab bo'lmadi"
            : "Failed to update password"),
      );
    } finally {
      setSavingPassword(false);
    }
  };

  if (isValidating) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
          <p className="text-sm text-muted-foreground">
            Verifying authentication...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  if (mustChangePassword) {
    const isUz = lang === "uz";
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-md rounded-3xl border border-border bg-card p-6 md:p-8 shadow-xl space-y-6">
          <div className="space-y-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <KeyRound className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">
              {isUz ? "Yangi parol o'rnating" : "Set your new password"}
            </h1>
            <p className="text-sm text-muted-foreground">
              {isUz
                ? "Siz vaqtinchalik parol bilan kirdingiz. Davom etish uchun o'zingizning yangi parolingizni kiriting."
                : "You signed in with a temporary password. Please set a new personal password to continue."}
            </p>
          </div>

          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="first-new-password">
                {isUz ? "Yangi parol" : "New password"}
              </Label>
              <div className="relative">
                <Input
                  id="first-new-password"
                  type={showPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={isUz ? "Kamida 6 ta belgi" : "Minimum 6 characters"}
                  className="h-11 rounded-2xl pr-10"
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

            <div className="space-y-2">
              <Label htmlFor="first-confirm-password">
                {isUz ? "Yangi parolni tasdiqlang" : "Confirm new password"}
              </Label>
              <Input
                id="first-confirm-password"
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={isUz ? "Parolni qayta kiriting" : "Re-enter password"}
                className="h-11 rounded-2xl"
                required
              />
            </div>

            {passwordError ? (
              <p className="text-xs font-medium text-red-500">{passwordError}</p>
            ) : null}

            <Button
              type="submit"
              className="w-full h-11 rounded-2xl"
              disabled={savingPassword}
            >
              {savingPassword ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isUz ? (
                "Parolni saqlash va davom etish"
              ) : (
                "Save password & continue"
              )}
            </Button>

            <Button
              type="button"
              variant="ghost"
              className="w-full h-10 rounded-2xl text-muted-foreground"
              onClick={() => {
                authApi.logout();
                router.push(`/${lang}/login`);
              }}
            >
              <LogOut className="h-4 w-4 mr-2" />
              {isUz ? "Chiqish" : "Log out"}
            </Button>
          </form>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
