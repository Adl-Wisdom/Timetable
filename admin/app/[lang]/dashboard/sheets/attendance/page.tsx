import { type Locale } from "@/lib/i18n";
import { redirect } from "next/navigation";

export default async function AttendanceSheetsPage({
  params: { lang },
}: {
  params: { lang: Locale };
}) {
  redirect(`/${lang}/dashboard/attendance`);
}
