"use client";

import { useActionState, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { saveProject, type ProjectFormState } from "./actions";
import {
  PALETTE,
  PROJECT_STATUSES,
  fillOf,
  type PaletteName,
  type ProjectStatus,
} from "./constants";

export type ProjectValues = {
  id?: string;
  name: string;
  client_id: string;
  status: ProjectStatus;
  due_date: string | null;
  start_date?: string;
  kind?: string | null;
  scope?: string | null;
  drive_url: string | null;
  is_sensitive: boolean;
  color?: string;
  memberIds: string[];
};

const selectClass =
  "border-input bg-transparent focus-visible:border-ring focus-visible:ring-ring/50 h-8 w-full rounded-lg border px-2.5 text-sm outline-none focus-visible:ring-3";

export function ProjectForm({
  initial,
  clients,
  people,
  isOwner,
}: {
  initial?: ProjectValues;
  clients: { id: string; name: string }[];
  people: { id: string; name: string; role: string }[];
  isOwner: boolean;
}) {
  const t = useTranslations("Projects");
  const roles = useTranslations("Roles");
  const locale = useLocale();
  const [state, action, pending] = useActionState<ProjectFormState, FormData>(
    saveProject,
    { error: null },
  );
  const [color, setColor] = useState<string>(initial?.color ?? PALETTE.blue);

  return (
    <form
      action={action}
      className="bg-card flex max-w-xl flex-col gap-4 rounded-2xl border p-5"
    >
      <input type="hidden" name="locale" value={locale} />
      {initial?.id && <input type="hidden" name="id" value={initial.id} />}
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
      <div className="flex flex-col gap-2">
        <Label htmlFor="client_id">{t("client")}</Label>
        <select
          id="client_id"
          name="client_id"
          required
          defaultValue={initial?.client_id ?? ""}
          className={selectClass}
        >
          <option value="" disabled>
            {t("chooseClient")}
          </option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="status">{t("status")}</Label>
          <select
            id="status"
            name="status"
            defaultValue={initial?.status ?? "active"}
            className={selectClass}
          >
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`statuses.${s}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="due_date">{t("dueDate")}</Label>
          <Input
            id="due_date"
            name="due_date"
            type="date"
            dir="ltr"
            defaultValue={initial?.due_date ?? ""}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="start_date">{t("startDate")}</Label>
          <Input
            id="start_date"
            name="start_date"
            type="date"
            dir="ltr"
            required
            // A new project starts today (Cairo) unless changed.
            defaultValue={
              initial?.start_date ??
              new Date().toLocaleDateString("en-CA", {
                timeZone: "Africa/Cairo",
              })
            }
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="kind">{t("kind")}</Label>
          {/* Typed freely each time; the list only suggests. */}
          <Input
            id="kind"
            name="kind"
            list="project-kinds"
            maxLength={60}
            defaultValue={initial?.kind ?? ""}
          />
          <datalist id="project-kinds">
            {t("kinds")
              .split(",")
              .map((k) => (
                <option key={k} value={k} />
              ))}
          </datalist>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="scope">{t("scope")}</Label>
        <textarea
          id="scope"
          name="scope"
          rows={3}
          maxLength={2000}
          placeholder={t("scopeHint")}
          defaultValue={initial?.scope ?? ""}
          className="border-input focus-visible:border-ring focus-visible:ring-ring/50 w-full rounded-lg border bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:ring-3"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="drive_url">{t("driveUrl")}</Label>
        <Input
          id="drive_url"
          name="drive_url"
          type="url"
          dir="ltr"
          placeholder="https://drive.google.com/…"
          defaultValue={initial?.drive_url ?? ""}
          maxLength={500}
        />
      </div>
      {isOwner && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">{t("color")}</legend>
          <input type="hidden" name="color" value={color} />
          <div className="flex flex-wrap items-center gap-2">
            {(Object.keys(PALETTE) as PaletteName[]).map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setColor(PALETTE[name])}
                aria-label={t(`colors.${name}`)}
                aria-pressed={color === PALETTE[name]}
                title={t(`colors.${name}`)}
                className={cn(
                  "ring-border size-8 rounded-full ring-1",
                  color === PALETTE[name] &&
                    "ring-foreground ring-offset-background ring-2 ring-offset-2",
                )}
                style={{ background: fillOf(PALETTE[name]) }}
              />
            ))}
            {/* Any other colour, from the browser's own picker. */}
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              aria-label={t("colorCustom")}
              title={t("colorCustom")}
              className="h-8 w-12 cursor-pointer rounded-lg border bg-transparent p-0.5"
            />
          </div>
          <span className="text-muted-foreground text-xs">
            {t("colorHint")}
          </span>
        </fieldset>
      )}
      {isOwner && (
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            name="is_sensitive"
            defaultChecked={initial?.is_sensitive}
            className="mt-0.5"
          />
          <span>
            {t("sensitive")}
            <span className="text-muted-foreground block">
              {t("sensitiveHint")}
            </span>
          </span>
        </label>
      )}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">{t("members")}</legend>
        {people.length === 0 && (
          <p className="text-muted-foreground text-sm">{t("noPeople")}</p>
        )}
        <div className="grid max-h-64 grid-cols-1 gap-1 overflow-y-auto rounded-lg border p-3 sm:grid-cols-2">
          {people.map((p) => (
            <label key={p.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="members"
                value={p.id}
                defaultChecked={initial?.memberIds.includes(p.id)}
              />
              <span>{p.name}</span>
              <span className="text-muted-foreground text-xs">
                {roles(p.role)}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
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
