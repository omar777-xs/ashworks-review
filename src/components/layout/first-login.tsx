import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { signOut } from "@/app/[locale]/login/actions";
import {
  NameForm,
  PasswordForm,
} from "@/app/[locale]/(app)/profile/account-form";

/**
 * First sign-in, or after a temporary password (migration first_login_avatars): the person writes
 * their name and must choose their own password before any page opens. The app layout shows this
 * instead of the site until the password is changed.
 */
export async function FirstLogin({
  name,
  locale,
}: {
  name: string;
  locale: string;
}) {
  const [t, common] = await Promise.all([
    getTranslations("FirstLogin"),
    getTranslations("Common"),
  ]);
  return (
    <main className="grid min-h-screen place-items-center p-4">
      <div className="bg-card flex w-full max-w-md flex-col gap-8 rounded-2xl border p-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold">{t("title")}</h1>
          <p className="text-muted-foreground text-sm">{t("body")}</p>
        </div>
        <NameForm name={name} />
        <PasswordForm next={null} />
        <form action={signOut}>
          <input type="hidden" name="locale" value={locale} />
          <Button type="submit" variant="ghost" size="sm">
            {common("signOut")}
          </Button>
        </form>
      </div>
    </main>
  );
}
