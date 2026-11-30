import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Period } from "./period";
import { PrintButton } from "./print-button";

/** Day / month switch, a date box to jump to any day or month, and previous / next. */
export async function PeriodBar({ p, today }: { p: Period; today: string }) {
  const t = await getTranslations("Dashboard");
  const month = p.mode === "month";
  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <div className="flex gap-1" role="group" aria-label={t("period")}>
        {(["day", "month"] as const).map((m) => (
          <Link
            key={m}
            href={
              m === "month"
                ? `/?month=${p.key.slice(0, 7)}`
                : `/?day=${month ? today : p.key}`
            }
            aria-current={m === p.mode ? "page" : undefined}
            className={buttonVariants({
              variant: m === p.mode ? "default" : "outline",
              size: "sm",
            })}
          >
            {t(m === "day" ? "daily" : "monthly")}
          </Link>
        ))}
      </div>
      <Link
        href={p.prev}
        className={buttonVariants({ variant: "outline", size: "sm" })}
      >
        {t("prev")}
      </Link>
      <form className="flex gap-1">
        <Input
          key={p.key}
          name={p.mode}
          type={month ? "month" : "date"}
          defaultValue={p.key}
          max={month ? today.slice(0, 7) : today}
          dir="ltr"
          aria-label={t("pick")}
          className="h-8 w-40"
        />
        <button
          type="submit"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          {t("show")}
        </button>
      </form>
      <Link
        href={p.next}
        className={buttonVariants({ variant: "outline", size: "sm" })}
      >
        {t("next")}
      </Link>
      {!p.live && (
        <Link
          href={month ? "/?month=" + today.slice(0, 7) : "/"}
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
        >
          {t(month ? "thisMonth" : "today")}
        </Link>
      )}
      {month && <PrintButton label={t("print")} />}
    </div>
  );
}
