"use client";

import { useActionState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PRIORITIES } from "../tasks/constants";
import { saveRequest, type RequestFormState } from "./actions";
import { KINDS, STATUSES } from "./constants";

export type RequestValues = {
  id?: string;
  title: string;
  body: string | null;
  kind: string;
  status: string;
  priority: string;
  client_id: string | null;
  project_id: string | null;
  assigned_to: string | null;
};
type Opt = { id: string; name: string };

const field =
  "border-input bg-transparent focus-visible:border-ring focus-visible:ring-ring/50 w-full rounded-lg border px-2.5 text-sm outline-none focus-visible:ring-3";

function Select({
  name,
  label,
  value,
  options,
  none,
}: {
  name: string;
  label: string;
  value: string;
  options: Opt[];
  none: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={name}>{label}</Label>
      <select
        id={name}
        name={name}
        defaultValue={value}
        className={`${field} h-8`}
      >
        <option value="">{none}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </div>
  );
}

export function RequestForm({
  initial,
  clients,
  projects,
  people,
}: {
  initial?: RequestValues;
  clients: Opt[];
  projects: Opt[];
  people: Opt[];
}) {
  const t = useTranslations("Requests");
  const locale = useLocale();
  const [state, action, pending] = useActionState<RequestFormState, FormData>(
    saveRequest,
    { error: null },
  );
  const enums = (
    name: string,
    label: string,
    keys: readonly string[],
    ns: string,
    value: string,
  ) => (
    <div className="flex flex-col gap-2">
      <Label htmlFor={name}>{label}</Label>
      <select
        id={name}
        name={name}
        defaultValue={value}
        className={`${field} h-8`}
      >
        {keys.map((k) => (
          <option key={k} value={k}>
            {t(`${ns}.${k}`)}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <form
      action={action}
      className="bg-card flex max-w-xl flex-col gap-4 rounded-2xl border p-5"
    >
      <input type="hidden" name="locale" value={locale} />
      {initial?.id && <input type="hidden" name="id" value={initial.id} />}
      <div className="flex flex-col gap-2">
        <Label htmlFor="title">{t("name")}</Label>
        <Input
          id="title"
          name="title"
          defaultValue={initial?.title}
          required
          maxLength={160}
        />
      </div>
      <div className="grid grid-cols-3 gap-4">
        {enums("kind", t("kind"), KINDS, "kinds", initial?.kind ?? "request")}
        {enums(
          "status",
          t("status"),
          STATUSES,
          "statuses",
          initial?.status ?? "open",
        )}
        {enums(
          "priority",
          t("priority"),
          PRIORITIES,
          "priorities",
          initial?.priority ?? "medium",
        )}
      </div>
      <Select
        name="client_id"
        label={t("client")}
        value={initial?.client_id ?? ""}
        options={clients}
        none={t("none")}
      />
      <Select
        name="project_id"
        label={t("project")}
        value={initial?.project_id ?? ""}
        options={projects}
        none={t("none")}
      />
      <Select
        name="assigned_to"
        label={t("assignee")}
        value={initial?.assigned_to ?? ""}
        options={people}
        none={t("none")}
      />
      <div className="flex flex-col gap-2">
        <Label htmlFor="body">{t("description")}</Label>
        <textarea
          id="body"
          name="body"
          rows={4}
          maxLength={4000}
          defaultValue={initial?.body ?? ""}
          className={`${field} py-2`}
        />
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
