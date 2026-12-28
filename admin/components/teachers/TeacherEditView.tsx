"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Eye, Loader2, Send } from "lucide-react";
import { toast } from "sonner";

import { teachersApi } from "@/lib/api";
import { TeacherForm } from "@/components/teachers/TeacherForm";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  teacherGlassAvatar,
  teacherGlassCard,
  teacherLightWash,
} from "@/components/teachers/teacherGlass";

export function TeacherEditView({
  lang,
  id,
  dict,
}: {
  lang: string;
  id: string;
  dict: any;
}) {
  const queryClient = useQueryClient();
  const t = dict?.teachers ?? {};

  const { data: teacher, isLoading } = useQuery({
    queryKey: ["teachers", id],
    queryFn: () => teachersApi.getById(id).then((res) => res.data.data),
  });

  const updateMutation = useMutation({
    mutationFn: (data: any) => teachersApi.update(id, data),
  });

  const resendCredentialsMutation = useMutation({
    mutationFn: () => teachersApi.resendCredentials(id),
    onSuccess: () => {
      toast.success(t.credentialsSentSuccess || "Kirish ma'lumotlari yuborildi");
      queryClient.invalidateQueries({ queryKey: ["teachers", id] });
      queryClient.invalidateQueries({ queryKey: ["teachers"] });
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message ||
          err?.message ||
          "Kirish ma'lumotlarini yuborib bo'lmadi",
      );
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-primary/60" />
      </div>
    );
  }

  if (!teacher) {
    return (
      <div className="py-20 text-center text-muted-foreground">
        {t.notFound || "O'qituvchi topilmadi"}
      </div>
    );
  }

  const hasLogin = !!teacher?.user?.lastLoginAt;
  const canResend = !!teacher?.user?.email;
  const initials = String(teacher.fullName || "")
    .split(" ")
    .map((part: string) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="relative container max-w-7xl space-y-8 py-8">
      <div aria-hidden className={teacherLightWash} />
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="space-y-4">
          <Link
            href={`/${lang}/dashboard/teachers`}
            className="inline-flex items-center text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="mr-2 h-3.5 w-3.5" />
            {t.backToTeachers || "O'qituvchilarga qaytish"}
          </Link>
          <div className="flex items-center gap-4">
            <div className={`flex h-14 w-14 items-center justify-center rounded-2xl border text-lg font-bold ${teacherGlassAvatar}`}>
              {initials}
            </div>
            <div>
              <p className="text-sm text-muted-foreground">
                {t.editTitle || "O'qituvchini tahrirlash"}
              </p>
              <h1 className="text-3xl font-bold tracking-tight">
                {teacher.fullName}
              </h1>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/${lang}/dashboard/teachers/${id}/view`}>
            <Button variant="outline" className="rounded-2xl">
              <Eye className="mr-2 h-4 w-4" />
              {t.viewProfile || "Profilni ko'rish"}
            </Button>
          </Link>
          <Button type="submit" form="teacher-form" className="rounded-2xl">
            {dict?.common?.save || "Saqlash"}
          </Button>
        </div>
      </div>

      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <TeacherForm
          teacher={teacher}
          lang={lang}
          dict={dict}
          successHref={`/${lang}/dashboard/teachers/${id}/view`}
          onSubmit={async (data) => {
            try {
              await updateMutation.mutateAsync(data);
              toast.success(t.updateSuccess || "O'qituvchi yangilandi");
              queryClient.invalidateQueries({ queryKey: ["teachers", id] });
              queryClient.invalidateQueries({ queryKey: ["teacher", id] });
              queryClient.invalidateQueries({ queryKey: ["teachers"] });
            } catch (err: any) {
              toast.error(
                err?.response?.data?.message ||
                  err?.message ||
                  "O'qituvchini yangilab bo'lmadi",
              );
              throw err;
            }
          }}
        />

        <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
          <section className={`${teacherGlassCard} p-5`}>
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {t.account || "Hisob"}
            </h2>
            <div className="space-y-4 text-sm">
              <div>
                <p className="text-muted-foreground">{t.email || "Email"}</p>
                <p className="mt-1 font-medium">
                  {teacher.user?.email || teacher.email || "—"}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">
                  {dict?.common?.status || "Holat"}
                </p>
                <div className="mt-1">
                  <Badge variant={hasLogin ? "default" : "secondary"}>
                    {hasLogin
                      ? t.loggedIn || "Tizimga kirgan"
                      : t.notLoggedIn || "Hali kirmagan"}
                  </Badge>
                </div>
              </div>
              <div>
                <p className="text-muted-foreground">
                  {t.credentialsSent || "Yuborilgan vaqt"}
                </p>
                <p className="mt-1">
                  {teacher.user?.credentialsSentAt
                    ? new Date(teacher.user.credentialsSentAt).toLocaleString()
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">
                  {t.lastLogin || "Oxirgi kirish"}
                </p>
                <p className="mt-1">
                  {teacher.user?.lastLoginAt
                    ? new Date(teacher.user.lastLoginAt).toLocaleString()
                    : "—"}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                className="w-full rounded-2xl"
                disabled={!canResend || resendCredentialsMutation.isPending}
                onClick={() => resendCredentialsMutation.mutate()}
              >
                <Send className="mr-2 h-4 w-4" />
                {resendCredentialsMutation.isPending
                  ? dict?.common?.loading || "Yuklanmoqda..."
                  : t.resendCredentials || "Kirish ma'lumotlarini yuborish"}
              </Button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
