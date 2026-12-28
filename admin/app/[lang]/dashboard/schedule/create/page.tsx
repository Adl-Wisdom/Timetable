import { getDictionary, type Locale } from "@/lib/i18n";
import { CreateScheduleView } from "@/components/schedule/CreateScheduleView";

export default async function CreateSchedulePage({
  params: { lang },
}: {
  params: { lang: Locale };
}) {
  const dict = await getDictionary(lang);

  return <CreateScheduleView lang={lang} dict={dict} />;
}
