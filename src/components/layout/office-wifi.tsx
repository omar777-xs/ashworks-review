"use client";

import { useId, useState, useTransition } from "react";
import { Wifi } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { browserClient } from "@/lib/browser-write";
import { cn } from "@/lib/utils";

type Saved = { network: string; added_at: string };

/**
 * Owners and admins, from the office: one press saves the network this browser is on as the office
 * network (migration office_network_button keeps the newest 3 of each kind) and opens a small list
 * of the saved addresses. Sent from the browser so the database sees this browser's own address.
 * The list is a native popover, like the bell's: an outside click or Escape closes it.
 */
export function OfficeWifi({
  locale,
  text,
}: {
  locale: string;
  text: {
    label: string;
    saving: string;
    title: string;
    newest: string;
    failed: string;
  };
}) {
  const id = useId();
  const [saved, setSaved] = useState<Saved[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      setFailed(false);
      const supabase = await browserClient();
      const { data, error } = await supabase.rpc("add_office_network");
      if (error) {
        setFailed(true);
        return;
      }
      setSaved(data ?? []);
    });

  const when = (at: string) =>
    new Date(at).toLocaleString(locale, {
      timeZone: "Africa/Cairo",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    });

  return (
    <>
      {/* The same pill as the first version on the dashboard; on phones the
          bar has room for the icon only. */}
      <button
        type="button"
        popoverTarget={id}
        onClick={save}
        disabled={pending}
        className={cn(
          buttonVariants({ variant: "outline", size: "pill-sm" }),
          "shrink-0 max-md:size-11 max-md:rounded-xl max-md:border-0 max-md:bg-transparent max-md:p-0",
        )}
      >
        <Wifi aria-hidden className="max-md:size-5" />
        <span className="max-md:sr-only">{text.label}</span>
      </button>
      <div
        id={id}
        popover="auto"
        className="bell-popover glass text-popover-foreground rounded-2xl p-3"
      >
        <p className="pb-2 text-sm font-semibold">{text.title}</p>
        <div role="status" aria-live="polite" className="text-sm">
          {pending ? (
            <p className="text-muted-foreground">{text.saving}</p>
          ) : failed ? (
            <p className="text-destructive">{text.failed}</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {(saved ?? []).map((s, i) => (
                <li key={s.network} className="flex items-center gap-2">
                  <bdi dir="ltr" className="font-mono tabular-nums">
                    {s.network}
                  </bdi>
                  <span className="text-muted-foreground ms-auto text-xs">
                    {i === 0 ? text.newest : when(s.added_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
