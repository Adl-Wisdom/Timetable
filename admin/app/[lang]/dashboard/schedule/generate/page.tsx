import { getDictionary, type Locale } from "@/lib/i18n";
import { AIScheduleGenerateView } from "@/components/schedule/builder/AIScheduleGenerateView";

export default async function GenerateSchedulePage({
  params: { lang },
}: {
  params: { lang: Locale };
}) {
  const dict = await getDictionary(lang);

  return <AIScheduleGenerateView lang={lang} dict={dict} />;
}
