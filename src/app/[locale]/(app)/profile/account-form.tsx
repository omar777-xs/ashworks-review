"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/password-input";
import {
  changeEmail,
  changeName,
  changePassword,
  type AccountState,
} from "./actions";

const start: AccountState = { error: null, done: false };

/** The error or success line under each form. */
function Result({ state, done }: { state: AccountState; done: string }) {
  const errors = useTranslations("AccountErrors");
  if (state.error)
    return (
      <p role="alert" className="text-destructive text-sm">
        {errors(state.error)}
      </p>
    );
  if (state.done)
    return (
      <p role="status" className="text-sm">
        {done}
      </p>
    );
  return null;
}

/** Your own name, any time. Also shown on the first-sign-in screen. */
export function NameForm({ name }: { name: string }) {
  const t = useTranslations("Profile");
  const [state, action, pending] = useActionState(changeName, start);
  return (
    <form action={action} className="flex flex-col gap-3">
      <h2 className="font-medium">{t("nameTitle")}</h2>
      <Label htmlFor="full_name">{t("name")}</Label>
      <Input
        id="full_name"
        name="full_name"
        required
        maxLength={80}
        defaultValue={name}
        autoComplete="name"
      />
      <Button type="submit" disabled={pending} className="self-start">
        {t("saveName")}
      </Button>
      <Result state={state} done={t("nameDone")} />
    </form>
  );
}

/** Your own sign-in email; `next` is when it may change again (formatted), or null for now. */
function EmailForm({ email, next }: { email: string; next: string | null }) {
  const t = useTranslations("Profile");
  const [state, action, pending] = useActionState(changeEmail, start);
  return (
    <form action={action} className="flex flex-col gap-3">
      <h2 className="font-medium">{t("emailTitle")}</h2>
      <p className="text-muted-foreground text-sm">
        {t("currentEmail")} <span dir="ltr">{email}</span>
      </p>
      <fieldset disabled={!!next} className="flex flex-col gap-3">
        <Label htmlFor="email">{t("newEmail")}</Label>
        <Input
          id="email"
          name="email"
          type="email"
          dir="ltr"
          required
          maxLength={254}
          autoComplete="email"
        />
        <Button type="submit" disabled={pending} className="self-start">
          {t("changeEmail")}
        </Button>
      </fieldset>
      <p className="text-muted-foreground text-xs">
        {next ? t("emailNext", { date: next }) : t("emailRule")}
      </p>
      <Result state={state} done={t("emailDone")} />
    </form>
  );
}

/** Your own password; `next` is when it may change again (formatted), or null for now. */
export function PasswordForm({ next }: { next: string | null }) {
  const t = useTranslations("Profile");
  const [state, action, pending] = useActionState(changePassword, start);
  return (
    <form action={action} className="flex flex-col gap-3">
      <h2 className="font-medium">{t("passwordTitle")}</h2>
      <fieldset disabled={!!next} className="flex flex-col gap-3">
        <Label htmlFor="current">{t("currentPassword")}</Label>
        <PasswordInput
          id="current"
          name="current"
          required
          maxLength={72}
          autoComplete="current-password"
        />
        <Label htmlFor="password">{t("newPassword")}</Label>
        <PasswordInput
          id="password"
          name="password"
          required
          minLength={10}
          maxLength={72}
          autoComplete="new-password"
        />
        <Label htmlFor="confirm">{t("confirmPassword")}</Label>
        <PasswordInput
          id="confirm"
          name="confirm"
          required
          minLength={10}
          maxLength={72}
          autoComplete="new-password"
        />
        <Button type="submit" disabled={pending} className="self-start">
          {t("changePassword")}
        </Button>
      </fieldset>
      <p className="text-muted-foreground text-xs">
        {next ? t("passwordNext", { date: next }) : t("passwordRule")}
      </p>
      <Result state={state} done={t("passwordDone")} />
    </form>
  );
}

/** Name, sign-in email and password on My profile. */
export function AccountForm({
  name,
  email,
  emailNext,
  passwordNext,
}: {
  name: string;
  email: string;
  emailNext: string | null;
  passwordNext: string | null;
}) {
  return (
    <div className="flex max-w-md flex-col gap-8">
      <NameForm name={name} />
      <EmailForm email={email} next={emailNext} />
      <PasswordForm next={passwordNext} />
    </div>
  );
}
