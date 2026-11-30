"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fileRequest, type StaffRequestState } from "./actions";
import { STAFF_KINDS, type StaffKind } from "./constants";

const field =
  "border-input bg-transparent focus-visible:border-ring focus-visible:ring-ring/50 w-full rounded-lg border px-2.5 text-sm outline-none focus-visible:ring-3";

/** Leave, raise, tools or complaint, filed by the signed-in person for themselves. */
export function StaffRequestForm({ today }: { today: string }) {
  const t = useTranslations("Requests");
  const [kind, setKind] = useState<StaffKind>("leave");
  const [state, action, pending] = useActionState<StaffRequestState, FormData>(
    fileRequest,
    { error: null, done: false },
  );

  return (
    <form
      action={action}
      className="bg-card flex flex-col gap-3 rounded-2xl border p-5"
    >
      <h2 className="font-semibold">{t("fileTitle")}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="staff-kind">{t("kind")}</Label>
          <select
            id="staff-kind"
            name="kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as StaffKind)}
            className={`${field} h-9`}
          >
            {STAFF_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`kinds.${k}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="staff-title">{t("name")}</Label>
          <Input id="staff-title" name="title" required maxLength={160} />
        </div>
        {kind === "leave" && (
          <>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="starts_on">{t("from")}</Label>
              <Input
                id="starts_on"
                name="starts_on"
                type="date"
                dir="ltr"
                required
                defaultValue={today}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ends_on">{t("to")}</Label>
              <Input
                id="ends_on"
                name="ends_on"
                type="date"
                dir="ltr"
                required
                defaultValue={today}
              />
            </div>
          </>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="staff-body">{t("description")}</Label>
        <textarea
          id="staff-body"
          name="body"
          rows={3}
          maxLength={4000}
          className={`${field} py-2`}
        />
      </div>
      {kind === "complaint" && (
        <p className="text-muted-foreground text-xs">{t("fileHint")}</p>
      )}
      {state.error && (
        <p role="alert" className="text-destructive text-sm">
          {t(state.error === "invalid" ? "fileInvalid" : "fileFailed")}
        </p>
      )}
      {state.done && (
        <p role="status" className="text-sm">
          {t("fileDone")}
        </p>
      )}
      <Button
        type="submit"
        variant="chrome"
        size="pill"
        disabled={pending}
        className="self-start"
      >
        {t("fileSend")}
      </Button>
    </form>
  );
}
