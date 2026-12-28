import { getDictionary, type Locale } from "@/lib/i18n";
import { AdminUsersView } from "@/components/users/AdminUsersView";

export default async function UsersPage({
  params: { lang },
}: {
  params: { lang: Locale };
}) {
  const dict = await getDictionary(lang);
  return <AdminUsersView lang={lang} dict={dict} />;
}
