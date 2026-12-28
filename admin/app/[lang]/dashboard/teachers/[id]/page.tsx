import { getDictionary, type Locale } from "@/lib/i18n";
import { TeacherEditView } from "@/components/teachers/TeacherEditView";

export default async function TeacherDetailPage({
  params: { lang, id },
}: {
  params: { lang: Locale; id: string };
}) {
  const dict = await getDictionary(lang);
  return <TeacherEditView lang={lang} id={id} dict={dict} />;
}
