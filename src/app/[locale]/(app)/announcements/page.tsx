import { getTranslations, setRequestLocale } from "next-intl/server";
import { getAccess } from "@/lib/access";
import { ok } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { ConfirmButton } from "@/components/confirm-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Initials } from "@/components/initials";
import { avatarUrl } from "@/lib/avatar";
import { PageHeader } from "@/components/page-header";
import { deleteAnnouncement, postAnnouncement } from "./actions";

const field =
  "border-input bg-transparent focus-visible:border-ring focus-visible:ring-ring/50 w-full rounded-2xl border px-3.5 py-2.5 text-sm outline-none focus-visible:ring-3";

/** Messages from the owners and admins to everyone, newest first. */
export default async function AnnouncementsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ e?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, access, sp] = await Promise.all([
    getTranslations("Announcements"),
    getAccess(),
    searchParams,
  ]);
  if (!access) return null;
  const staff = access.role !== "employee";

  const supabase = await createClient();
  const { data } = ok(
    await supabase
      .from("announcements")
      .select("id, title, body, created_at, profiles(full_name, avatar_url)")
      .order("created_at", { ascending: false })
      .limit(50),
  );
  const when = (iso: string) =>
    new Date(iso).toLocaleString(locale, {
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Africa/Cairo",
    });

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <PageHeader title={t("title")} />

      {staff && (
        <form
          action={postAnnouncement}
          className="bg-card flex flex-col gap-3 rounded-2xl border p-5"
        >
          <input type="hidden" name="locale" value={locale} />
          <Input
            name="title"
            required
            maxLength={160}
            placeholder={t("subject")}
            aria-label={t("subject")}
            className="h-9 rounded-full px-3.5"
          />
          <textarea
            name="body"
            rows={3}
            maxLength={4000}
            placeholder={t("message")}
            aria-label={t("message")}
            className={field}
          />
          {sp.e && (
            <p role="alert" className="text-destructive text-sm">
              {t("failed")}
            </p>
          )}
          <Button
            type="submit"
            variant="chrome"
            size="pill"
            className="self-start"
          >
            {t("post")}
          </Button>
        </form>
      )}

      {(data ?? []).length === 0 && (
        <p className="text-muted-foreground text-sm">{t("empty")}</p>
      )}
      <ul className="flex flex-col gap-3">
        {data?.map((a) => (
          <li
            key={a.id}
            // notifications link here (/announcements#id)
            id={a.id}
            className="bg-card flex scroll-mt-20 flex-col gap-2 rounded-2xl border p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 className="font-semibold">{a.title}</h2>
              {staff && (
                <form action={deleteAnnouncement}>
                  <input type="hidden" name="locale" value={locale} />
                  <input type="hidden" name="id" value={a.id} />
                  <ConfirmButton size="pill-sm" variant="ghost">
                    {t("delete")}
                  </ConfirmButton>
                </form>
              )}
            </div>
            {a.body && <p className="text-sm whitespace-pre-wrap">{a.body}</p>}
            <p className="text-muted-foreground flex items-center gap-2 text-xs">
              <Initials
                name={a.profiles?.full_name || "—"}
                src={avatarUrl(a.profiles?.avatar_url)}
                className="size-6 text-[0.6rem]"
              />
              {a.profiles?.full_name || "—"} · {when(a.created_at)}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
