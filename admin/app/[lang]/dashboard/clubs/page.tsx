import { getDictionary, type Locale } from "@/lib/i18n";
import { ClubsView } from "@/components/groups/ClubsView";

export default async function ClubsPage({
  params: { lang },
}: {
  params: { lang: Locale };
}) {
  const dict = await getDictionary(lang);

  return <ClubsView lang={lang} dict={dict} />;
}
