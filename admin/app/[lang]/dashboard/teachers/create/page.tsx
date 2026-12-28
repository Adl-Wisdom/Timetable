import { getDictionary, type Locale } from "@/lib/i18n";
import { CreateTeacherView } from "@/components/teachers/CreateTeacherView";

export default async function CreateTeacherPage({
  params: { lang },
}: {
  params: { lang: Locale };
}) {
  const dict = await getDictionary(lang);
  return <CreateTeacherView lang={lang} dict={dict} />;
}
