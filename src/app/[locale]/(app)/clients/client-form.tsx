"use client";

import { useActionState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveClient, type ClientFormState } from "./actions";

export type ClientValues = {
  id?: string;
  name: string;
  strategy_url: string | null;
  branding_url: string | null;
  drive_url: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  notes: string | null;
};

const section = "flex flex-col gap-3 border-t pt-4 first:border-t-0 first:pt-0";

/** One link field: an http(s) address shown left-to-right. */
function LinkField({
  name,
  label,
  value,
  placeholder,
}: {
  name: keyof ClientValues;
  label: string;
  value: string | null | undefined;
  placeholder: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        type="url"
        dir="ltr"
        placeholder={placeholder}
        defaultValue={value ?? ""}
        maxLength={500}
      />
    </div>
  );
}

export function ClientForm({ initial }: { initial?: ClientValues }) {
  const t = useTranslations("Clients");
  const locale = useLocale();
  const [state, action, pending] = useActionState<ClientFormState, FormData>(
    saveClient,
    { error: null },
  );

  return (
    <form
      action={action}
      className="bg-card flex max-w-2xl flex-col gap-4 rounded-2xl border p-5"
    >
      <input type="hidden" name="locale" value={locale} />
      {initial?.id && <input type="hidden" name="id" value={initial.id} />}

      <div className={section}>
        <div className="flex flex-col gap-2">
          <Label htmlFor="name">{t("name")}</Label>
          <Input
            id="name"
            name="name"
            defaultValue={initial?.name}
            required
            maxLength={120}
          />
        </div>
      </div>

      <div className={section}>
        <h2 className="text-sm font-semibold">{t("filesTitle")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <LinkField
            name="strategy_url"
            label={t("strategyUrl")}
            value={initial?.strategy_url}
            placeholder="https://"
          />
          <LinkField
            name="branding_url"
            label={t("brandingUrl")}
            value={initial?.branding_url}
            placeholder="https://"
          />
        </div>
        <LinkField
          name="drive_url"
          label={t("driveUrl")}
          value={initial?.drive_url}
          placeholder="https://drive.google.com/…"
        />
      </div>

      <div className={section}>
        <h2 className="text-sm font-semibold">{t("contact")}</h2>
        <p className="text-muted-foreground text-xs">{t("privateHint")}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="contact_name">{t("contactName")}</Label>
            <Input
              id="contact_name"
              name="contact_name"
              defaultValue={initial?.contact_name ?? ""}
              maxLength={120}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="contact_phone">{t("contactPhone")}</Label>
            <Input
              id="contact_phone"
              name="contact_phone"
              dir="ltr"
              defaultValue={initial?.contact_phone ?? ""}
              maxLength={40}
            />
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="notes">{t("notes")}</Label>
          <textarea
            id="notes"
            name="notes"
            rows={4}
            maxLength={2000}
            defaultValue={initial?.notes ?? ""}
            className="border-input focus-visible:border-ring focus-visible:ring-ring/50 w-full rounded-lg border bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:ring-3"
          />
        </div>
      </div>

      {state.error && (
        <p role="alert" className="text-destructive text-sm">
          {t(`error.${state.error}`)}
        </p>
      )}
      <Button
        type="submit"
        variant="chrome"
        size="pill"
        disabled={pending}
        className="self-start"
      >
        {pending ? t("saving") : t("save")}
      </Button>
    </form>
  );
}
