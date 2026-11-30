import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/confirm-button";
import { PageHeader } from "@/components/page-header";
import { answerRequest, deleteRequest } from "./actions";
import { STATUSES } from "./constants";

type Request = {
  id: string;
  title: string;
  body: string | null;
  kind: string;
  status: string;
  reply: string | null;
  starts_on: string | null;
  ends_on: string | null;
  created_at: string;
};

const field =
  "border-input bg-transparent focus-visible:border-ring focus-visible:ring-ring/50 w-full rounded-lg border px-2.5 text-sm outline-none focus-visible:ring-3";

/** An employee request: what was asked, its status and the reply. Managers answer it here. */
export async function StaffRequest({
  r,
  author,
  canAnswer,
  locale,
  failed,
}: {
  r: Request;
  author: string;
  canAnswer: boolean;
  locale: string;
  failed: boolean;
}) {
  const t = await getTranslations("Requests");
  const day = (d: string) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString(locale, {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });

  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <Link
        href="/requests"
        className="text-muted-foreground text-sm hover:underline"
      >
        {t("title")}
      </Link>
      <PageHeader
        title={r.title}
        sub={`${t(`kinds.${r.kind}`)} · ${author} · ${new Date(
          r.created_at,
        ).toLocaleDateString(locale, { timeZone: "Africa/Cairo" })}`}
      />
      {failed && (
        <p role="alert" className="text-destructive text-sm">
          {t("answerFailed")}
        </p>
      )}

      <section className="bg-card flex flex-col gap-4 rounded-2xl border p-5">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">{t("status")}</dt>
            <dd className="font-medium">{t(`staffStatuses.${r.status}`)}</dd>
          </div>
          {r.starts_on && r.ends_on && (
            <div>
              <dt className="text-muted-foreground">
                {t("from")} – {t("to")}
              </dt>
              <dd>
                {day(r.starts_on)} – {day(r.ends_on)}
              </dd>
            </div>
          )}
        </dl>
        {r.body && <p className="text-sm whitespace-pre-wrap">{r.body}</p>}
      </section>

      {canAnswer ? (
        <form
          action={answerRequest}
          className="bg-card flex flex-col gap-3 rounded-2xl border p-5"
        >
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="id" value={r.id} />
          <label className="flex flex-col gap-1.5 text-sm">
            {t("status")}
            <select
              name="status"
              defaultValue={r.status}
              className={`${field} h-9`}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t(`staffStatuses.${s}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            {t("reply")}
            <textarea
              name="reply"
              rows={3}
              maxLength={2000}
              defaultValue={r.reply ?? ""}
              className={`${field} py-2`}
            />
          </label>
          {r.kind === "leave" && (
            <p className="text-muted-foreground text-xs">{t("leaveNote")}</p>
          )}
          <Button
            type="submit"
            variant="chrome"
            size="pill"
            className="self-start"
          >
            {t("answer")}
          </Button>
        </form>
      ) : (
        <section className="bg-card flex flex-col gap-1 rounded-2xl border p-5 text-sm">
          <h2 className="font-semibold">{t("reply")}</h2>
          <p
            className={
              r.reply ? "whitespace-pre-wrap" : "text-muted-foreground"
            }
          >
            {r.reply ?? t("noReply")}
          </p>
        </section>
      )}

      {canAnswer && (
        <form action={deleteRequest}>
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="id" value={r.id} />
          <ConfirmButton
            size="pill"
            message={
              r.kind === "leave" && r.status === "resolved"
                ? t("deleteLeaveConfirm")
                : undefined
            }
          >
            {t("delete")}
          </ConfirmButton>
        </form>
      )}
    </div>
  );
}
