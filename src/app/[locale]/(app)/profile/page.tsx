import { cookies } from "next/headers";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DeviceList } from "@/components/device-list";
import { DEVICE_COOKIE, deviceHash } from "@/lib/device";
import { PushToggle } from "./push-toggle";
import { getAccess } from "@/lib/access";
import { ok } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { AvatarView } from "@/components/avatar-view";
import { AvatarUpload } from "./avatar-upload";
import { PageHeader } from "@/components/page-header";
import { AccountForm } from "./account-form";
import { ScoreSection } from "./score";

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, roles, access] = await Promise.all([
    getTranslations("Profile"),
    getTranslations("Roles"),
    getAccess(),
  ]);
  if (!access) return null;
  const supabase = await createClient();
  const [{ data: deductions }, me, limits, devices, jar] = await Promise.all([
    supabase
      .from("deductions")
      .select("id, work_date, amount, reason")
      .eq("profile_id", access.userId)
      .order("work_date", { ascending: false })
      .limit(30),
    supabase
      .from("profiles")
      .select("email, full_name")
      .eq("id", access.userId)
      .maybeSingle(),
    supabase.rpc("my_account_limits"),
    supabase
      .from("user_devices")
      .select("id, label, last_seen_at, key_hash")
      .eq("profile_id", access.userId)
      .order("created_at")
      .limit(10),
    cookies(),
  ]);
  const key = jar.get(DEVICE_COOKIE)?.value;
  const current = key ? await deviceHash(key) : undefined;
  const next = ok(limits).data?.[0];
  const day = (iso: string | null | undefined) =>
    iso
      ? new Date(iso).toLocaleDateString(locale, {
          day: "numeric",
          month: "long",
          timeZone: "Africa/Cairo",
        })
      : null;
  const date = (d: string) =>
    new Date(`${d}T00:00:00`).toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <div className="flex items-end gap-4">
        <AvatarView
          id="my-photo"
          name={access.name}
          src={access.avatar}
          openLabel={t("photoOpen")}
          className="size-14 text-xl"
        />
        <PageHeader
          title={t("title")}
          sub={`${access.name} · ${roles(access.role)}`}
        />
      </div>
      <section className="bg-card flex flex-col gap-3 rounded-2xl border p-5">
        <h2 className="font-semibold">{t("photoTitle")}</h2>
        <AvatarUpload userId={access.userId} hasPhoto={!!access.avatar} />
      </section>
      <ScoreSection userId={access.userId} locale={locale} />
      <PushToggle
        text={{
          title: t("push.title"),
          on: t("push.on"),
          off: t("push.off"),
          statusOn: t("push.statusOn"),
          statusOff: t("push.statusOff"),
          unsupported: t("push.unsupported"),
          install: t("push.install"),
          denied: t("push.denied"),
          failed: t("push.failed"),
        }}
      />
      <section
        id="devices"
        className="bg-card flex scroll-mt-20 flex-col gap-3 rounded-2xl border p-5"
      >
        <div>
          <h2 className="font-semibold">{t("devicesTitle")}</h2>
          <p className="text-muted-foreground text-sm">{t("devicesHint")}</p>
        </div>
        <DeviceList
          devices={ok(devices).data ?? []}
          current={current}
          locale={locale}
        />
      </section>
      <section className="bg-card rounded-2xl border p-5">
        <AccountForm
          name={ok(me).data?.full_name ?? ""}
          email={ok(me).data?.email ?? ""}
          emailNext={day(next?.email_next)}
          passwordNext={day(next?.password_next)}
        />
      </section>
      <section className="bg-card flex flex-col gap-3 rounded-2xl border p-5">
        <h2 className="font-semibold">{t("deductions")}</h2>
        {(deductions ?? []).length === 0 && (
          <p className="text-muted-foreground text-sm">{t("noDeductions")}</p>
        )}
        {(deductions ?? []).length > 0 && (
          <ul className="divide-y">
            {deductions?.map((d) => (
              <li key={d.id} className="flex flex-wrap gap-x-3 py-2.5 text-sm">
                <b dir="ltr">{d.amount}</b>
                <span className="text-muted-foreground">
                  {date(d.work_date)}
                </span>
                {d.reason && <span>{d.reason}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
