"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/password-input";
import type { AppRole } from "@/lib/supabase/database.types";
import { createAccount, type NewAccountState } from "./actions";

const select =
  "border-input bg-transparent h-8 w-full rounded-lg border px-2.5 text-sm";

/** New account with a first password the creator passes on; the person changes it from their profile. */
export function AddAccount({ roles }: { roles: AppRole[] }) {
  const t = useTranslations("Settings.add");
  const roleNames = useTranslations("Roles");
  const errors = useTranslations("AccountErrors");
  const [state, action, pending] = useActionState<NewAccountState, FormData>(
    createAccount,
    { error: null, created: null },
  );

  return (
    <form action={action} className="flex flex-col gap-3 pt-4">
      <p className="text-muted-foreground text-sm">{t("hint")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="new-name">{t("name")}</Label>
          <Input id="new-name" name="full_name" maxLength={80} />
          <span className="text-muted-foreground text-xs">{t("nameHint")}</span>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="new-email">{t("email")}</Label>
          <Input
            id="new-email"
            name="email"
            type="email"
            dir="ltr"
            required
            maxLength={254}
            autoComplete="off"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="new-password">{t("password")}</Label>
          <PasswordInput
            id="new-password"
            name="password"
            required
            minLength={10}
            maxLength={72}
            autoComplete="off"
          />
          <span className="text-muted-foreground text-xs">
            {t("passwordHint")}
          </span>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="new-role">{t("role")}</Label>
          <select
            id="new-role"
            name="role"
            defaultValue="employee"
            className={select}
          >
            {roles.map((r) => (
              <option key={r} value={r}>
                {roleNames(r)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {state.error && (
        <p role="alert" className="text-destructive text-sm">
          {errors(state.error)}
        </p>
      )}
      {state.created && (
        <p role="status" className="text-sm">
          {t("created", { email: state.created })}
        </p>
      )}
      <Button
        type="submit"
        variant="chrome"
        size="pill"
        disabled={pending}
        className="self-start"
      >
        {t("submit")}
      </Button>
    </form>
  );
}
