import { redirect } from "next/navigation";
import type { Locale } from "@/lib/i18n";

export default function CreateTeacherRedirectPage({
  params: { lang },
}: {
  params: { lang: Locale };
}) {
  redirect(`/${lang}/dashboard/users/create?role=TEACHER`);
}
