import { LiveSync } from "@/components/layout/live-unread";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { OfficeWifi } from "@/components/layout/office-wifi";
import { NotificationsBell } from "@/components/layout/notifications-bell";
import { FlashToast } from "@/components/layout/flash-toast";
import { FirstLogin } from "@/components/layout/first-login";
import { FLASH_COOKIE } from "@/lib/flash";
import { KNOWN_TYPES, toneOf } from "./notifications/constants";
import { can, getAccess, isDeviceBlocked } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const supabase = await createClient();
  const [access, t, common, search, officeT, jar, unread, latest] =
    await Promise.all([
      getAccess(),
      getTranslations("Notifications"),
      getTranslations("Common.flash"),
      getTranslations("Search"),
      getTranslations("Office"),
      cookies(),
      supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .is("read_at", null),
      // The bell's list: the newest three, read or not.
      supabase
        .from("notifications")
        .select("id, type, body, link, read_at, created_at")
        .order("created_at", { ascending: false })
        .limit(3),
    ]);
  if (!access) {
    // Signed out, deactivated, or a third device: the proxy clears the session on ?out (cookies
    // cannot be written here); ?device tells the sign-in page why.
    const why = (await isDeviceBlocked()) ? "&device=1" : "";
    redirect(`/${locale}/login?out=1${why}`);
  }
  // New account or temporary password: choose your own password before any page opens.
  if (access.mustChangePassword)
    return <FirstLogin name={access.name} locale={locale} />;

  const bell = (
    <NotificationsBell
      unread={unread.count ?? 0}
      text={{ title: t("title"), empty: t("empty"), all: t("seeAll") }}
      items={(latest.data ?? []).map((n) => ({
        id: n.id,
        label: KNOWN_TYPES.includes(n.type) ? t(`types.${n.type}`) : n.type,
        body: n.body,
        // marks it read on the way (notifications/[id]/route.ts)
        href: `/${locale}/notifications/${n.id}`,
        unread: !n.read_at,
        tone: toneOf(n.type),
        when: new Date(n.created_at).toLocaleString(locale, {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "Africa/Cairo",
        }),
      }))}
    />
  );

  // Owners and admins save the office network from both bars (migration office_network_button).
  const office =
    access.role === "employee" ? null : (
      <OfficeWifi
        locale={locale}
        text={{
          label: officeT("label"),
          saving: officeT("saving"),
          title: officeT("title"),
          newest: officeT("newest"),
          failed: officeT("failed"),
        }}
      />
    );

  return (
    <div className="flex min-h-screen flex-1 flex-col md:flex-row">
      <Sidebar
        role={access.role}
        name={access.name}
        avatar={access.avatar}
        locale={locale}
        unread={unread.count ?? 0}
        bell={bell}
        office={office}
        reviewer={can(access, "manage_tasks") || can(access, "approve_tasks")}
      />
      <LiveSync userId={access.userId} initial={unread.count ?? 0} />
      <FlashToast
        value={jar.get(FLASH_COOKIE)?.value ?? null}
        text={{ saved: common("saved"), deleted: common("deleted") }}
      />
      {/* The top bar (and its bell list) sits outside <main>: it is not the page's content. */}
      <div className="min-w-0 flex-1 p-4 md:p-6 md:ps-3">
        <Topbar
          name={access.name}
          bell={bell}
          office={office}
          locale={locale}
          searchLabel={search("short")}
        />
        <main className="mx-auto w-full max-w-[1440px] md:pt-4">
          {children}
        </main>
      </div>
    </div>
  );
}
