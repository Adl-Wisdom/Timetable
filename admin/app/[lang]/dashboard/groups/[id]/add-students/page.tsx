import { getDictionary, type Locale } from "@/lib/i18n";
import { AddStudentsToGroupView } from "@/components/groups/AddStudentsToGroupView";

export default async function AddStudentsToGroupPage({
  params: { lang, id },
}: {
  params: { lang: Locale; id: string };
}) {
  const dict = await getDictionary(lang);
  return <AddStudentsToGroupView lang={lang} dict={dict} groupId={id} />;
}
