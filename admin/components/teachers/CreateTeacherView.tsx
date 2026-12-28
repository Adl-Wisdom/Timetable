"use client";

import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

import { teachersApi } from "@/lib/api";
import { TeacherForm } from "@/components/teachers/TeacherForm";
import { teacherLightWash } from "@/components/teachers/teacherGlass";

export function CreateTeacherView({
  lang,
  dict,
}: {
  lang: string;
  dict: any;
}) {
  const queryClient = useQueryClient();
  const t = dict?.teachers ?? {};

  const createMutation = useMutation({
    mutationFn: teachersApi.create,
  });

  return (
    <div className="relative container max-w-5xl space-y-8 py-8">
      <div aria-hidden className={teacherLightWash} />
      <div className="space-y-4">
        <Link
          href={`/${lang}/dashboard/teachers`}
          className="inline-flex items-center text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="mr-2 h-3.5 w-3.5" />
          {t.backToTeachers || "O'qituvchilarga qaytish"}
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">
          {t.createTitle || "O'qituvchi qo'shish"}
        </h1>
      </div>

      <TeacherForm
        lang={lang}
        dict={dict}
        onSubmit={async (data) => {
          try {
            await createMutation.mutateAsync(data);
            toast.success(t.createSuccess || "O'qituvchi qo'shildi");
            queryClient.invalidateQueries({ queryKey: ["teachers"] });
          } catch (err: any) {
            toast.error(
              err?.response?.data?.message ||
                err?.message ||
                "O'qituvchini qo'shib bo'lmadi",
            );
            throw err;
          }
        }}
      />
    </div>
  );
}
