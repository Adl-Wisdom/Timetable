import { getDictionary, type Locale } from "@/lib/i18n";
import { ApiKeysView } from "@/components/api-keys/ApiKeysView";

export default async function ApiKeysPage({
  params: { lang },
}: {
  params: { lang: Locale };
}) {
  const dict = await getDictionary(lang);
  return <ApiKeysView lang={lang} dict={dict} />;
}
