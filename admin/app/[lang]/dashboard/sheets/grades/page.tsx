import { type Locale } from "@/lib/i18n";
import { redirect } from "next/navigation";

export default async function GradesSheetsPage({
  params: { lang },
}: {
  params: { lang: Locale };
}) {
  redirect(`/${lang}/dashboard/grades`);
}
