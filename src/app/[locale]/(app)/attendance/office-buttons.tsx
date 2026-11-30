"use client";

import { Button } from "@/components/ui/button";
import { browserClient, useBrowserWrite } from "@/lib/browser-write";

/**
 * Check-in or check-out, sent from the browser so the database can check the office network
 * (migration office_checkout_record_anywhere). The database sets the times itself.
 */
export function OfficeButton({
  kind,
  userId,
  day,
  text,
}: {
  kind: "in" | "out";
  userId: string;
  day: string;
  text: { label: string; notOffice: string; failed: string };
}) {
  const { error, pending, run } = useBrowserWrite();
  const send = () =>
    run(async () => {
      const supabase = await browserClient();
      const now = new Date().toISOString();
      const { error: failed } =
        kind === "in"
          ? await supabase.from("attendance").insert({
              profile_id: userId,
              work_date: day,
              check_in: now,
              status: "present",
            })
          : await supabase
              .from("attendance")
              .update({ check_out: now })
              .eq("profile_id", userId)
              .eq("work_date", day)
              .is("check_out", null);
      if (!failed) return null;
      return failed.message.includes("not_office")
        ? text.notOffice
        : text.failed;
    });

  return (
    <div className="flex flex-col items-end gap-1.5">
      <Button
        type="button"
        variant={kind === "in" ? "chrome" : "outline"}
        size="pill"
        disabled={pending}
        onClick={send}
      >
        {text.label}
      </Button>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
