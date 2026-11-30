"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/password-input";
import { setTempPassword, type TempPasswordState } from "./actions";

/** Owner: give someone who forgot their password a temporary one to send them. */
export function TempPassword({ profileId }: { profileId: string }) {
  const t = useTranslations("Settings.temp");
  const errors = useTranslations("AccountErrors");
  const [state, action, pending] = useActionState<TempPasswordState, FormData>(
    setTempPassword,
    { error: null, done: false },
  );
  const field = `temp-${profileId}`;

  return (
    <details className="text-sm">
      <summary className="text-muted-foreground cursor-pointer select-none">
        {t("open")}
      </summary>
      <form action={action} className="mt-2 flex flex-col gap-2">
        <input type="hidden" name="id" value={profileId} />
        <label htmlFor={field} className="text-muted-foreground text-xs">
          {t("label")}
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <div className="max-w-64 flex-1">
            <PasswordInput
              id={field}
              name="password"
              required
              minLength={10}
              maxLength={72}
              autoComplete="off"
            />
          </div>
          <Button
            type="submit"
            variant="outline"
            size="pill"
            disabled={pending}
          >
            {t("submit")}
          </Button>
        </div>
        {state.error && (
          <p role="alert" className="text-destructive">
            {errors(state.error)}
          </p>
        )}
        {state.done && <p role="status">{t("done")}</p>}
      </form>
    </details>
  );
}
