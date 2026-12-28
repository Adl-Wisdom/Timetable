import { getDictionary, type Locale } from "@/lib/i18n";
import { CreateUserView } from "@/components/users/CreateUserView";

export default async function CreateUserPage({
  params: { lang },
}: {
  params: { lang: Locale };
}) {
  const dict = await getDictionary(lang);
  return <CreateUserView lang={lang} dict={dict} />;
}
