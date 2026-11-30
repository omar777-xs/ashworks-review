import { LogOut, Search } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/logo";
import { Link } from "@/i18n/navigation";
import { navFor } from "@/lib/nav";
import type { AppRole } from "@/lib/supabase/database.types";
import { signOut } from "@/app/[locale]/login/actions";
import { SidebarNav } from "./sidebar-nav";
import { SidebarShell } from "./sidebar-shell";
import { ThemeToggle } from "./theme-toggle";
import { Initials } from "@/components/initials";

export async function Sidebar({
  role,
  name,
  avatar,
  locale,
  unread,
  bell,
  office,
  reviewer,
}: {
  role: AppRole;
  name: string;
  /** The person's photo, or null for their initial. */
  avatar: string | null;
  locale: string;
  unread: number;
  /** The notifications bell shown in the phone top bar. */
  bell: React.ReactNode;
  /** The office network button (owners and admins), also in the phone top bar. */
  office?: React.ReactNode;
  /** Can approve or request changes: shows Approvals. */
  reviewer: boolean;
}) {
  const t = await getTranslations();
  const items = navFor(role)
    .filter((i) => i.key !== "approvals" || reviewer)
    .map((i) => ({ ...i, label: t(`Nav.${i.key}`) }));
  const other = locale === "ar" ? "en" : "ar";

  return (
    <SidebarShell
      label={t("Common.menu")}
      brand={<Logo />}
      bar={
        <>
          {office}
          <Link
            href="/search"
            aria-label={t("Search.title")}
            className="hover:bg-accent grid size-11 place-items-center rounded-xl"
          >
            <Search className="size-5" />
          </Link>
          {bell}
        </>
      }
    >
      <Link href="/" className="px-2 pt-2 text-sm">
        <Logo />
      </Link>
      <div className="rail-scroll -mx-1 flex-1 overflow-x-hidden overflow-y-auto px-1">
        <SidebarNav items={items} soon={t("Common.soon")} unread={unread} />
      </div>
      <div className="border-sidebar-border flex flex-col gap-1 border-t pt-3">
        <ThemeToggle />
        <Link
          href="/"
          locale={other}
          className="hover:bg-sidebar-accent/60 flex h-10 items-center rounded-xl px-3 text-sm"
        >
          <span className="rail-label">{t("Common.switchLang")}</span>
        </Link>
        <div className="mt-2 flex items-center gap-3 px-2">
          <Initials name={name} src={avatar} className="size-9 text-sm" />
          <Link href="/profile" className="rail-label min-w-0 flex-1 text-sm">
            <div className="truncate font-medium">{name}</div>
            <div className="text-sidebar-foreground/60 text-xs">
              {t(`Roles.${role}`)}
            </div>
          </Link>
          <form action={signOut} className="rail-label">
            <input type="hidden" name="locale" value={locale} />
            <button
              type="submit"
              aria-label={t("Common.signOut")}
              title={t("Common.signOut")}
              className="hover:bg-sidebar-accent/60 grid size-10 place-items-center rounded-xl"
            >
              <LogOut className="size-4 rtl:-scale-x-100" />
            </button>
          </form>
        </div>
      </div>
    </SidebarShell>
  );
}
