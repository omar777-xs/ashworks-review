"use client";

import { useActionState, useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addTaskType, saveTask, type TaskFormState } from "./actions";
import { PRIORITIES, REPEATS } from "./constants";

export type TaskValues = {
  id?: string;
  title: string;
  project_id: string;
  priority: string;
  due_date: string | null;
  drive_url: string | null;
  description: string | null;
  task_type_id: string | null;
  repeat: string | null;
  assigneeIds: string[];
};

const field =
  "border-input bg-transparent focus-visible:border-ring focus-visible:ring-ring/50 w-full rounded-lg border px-2.5 text-sm outline-none focus-visible:ring-3";

export function TaskForm({
  initial,
  projects,
  people,
  types,
}: {
  initial?: TaskValues;
  projects: { id: string; name: string }[];
  people: { id: string; name: string }[];
  types: {
    id: string;
    name_ar: string;
    name_en: string;
    points: number;
    is_active: boolean;
  }[];
}) {
  const t = useTranslations("Tasks");
  const locale = useLocale();
  const [state, action, pending] = useActionState<TaskFormState, FormData>(
    saveTask,
    { error: null },
  );
  // Types can be added here, so the list and the choice live in state.
  const [typeList, setTypeList] = useState(types);
  const [typeId, setTypeId] = useState(initial?.task_type_id ?? "");
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPoints, setNewPoints] = useState("1");
  const [typeError, setTypeError] = useState<string | null>(null);
  const [savingType, startType] = useTransition();
  const saveType = () =>
    startType(async () => {
      setTypeError(null);
      const name = newName.trim();
      const points = Number(newPoints);
      const res = await addTaskType(name, points);
      if ("error" in res) {
        setTypeError(t(`newType.${res.error}`));
        return;
      }
      setTypeList((list) => [
        ...list,
        {
          id: res.id,
          name_ar: name,
          name_en: name,
          points: res.points,
          is_active: true,
        },
      ]);
      setTypeId(res.id);
      setAdding(false);
      setNewName("");
      setNewPoints("1");
    });

  return (
    <form action={action} className="flex max-w-xl flex-col gap-4">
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
      <div className="flex flex-col gap-2">
        <Label htmlFor="project_id">{t("project")}</Label>
        <select
          id="project_id"
          name="project_id"
          required
          defaultValue={initial?.project_id ?? ""}
          className={`${field} h-8`}
        >
          <option value="" disabled>
            {t("chooseProject")}
          </option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="task_type_id">{t("type")}</Label>
        {/* Every task needs a type (it decides the points). A disabled type stays listed for the tasks that already use it. */}
        <div className="flex gap-2">
          <select
            id="task_type_id"
            name="task_type_id"
            required
            value={typeId}
            onChange={(e) => setTypeId(e.target.value)}
            className={`${field} h-8`}
          >
            <option value="" disabled>
              {t("chooseType")}
            </option>
            {typeList
              .filter((x) => x.is_active || x.id === initial?.task_type_id)
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {locale === "ar" ? x.name_ar : x.name_en} ·{" "}
                  {t("points", { n: x.points })}
                </option>
              ))}
          </select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={adding}
            onClick={() => setAdding((a) => !a)}
            className="shrink-0"
          >
            <Plus aria-hidden />
            {t("newType.add")}
          </Button>
        </div>
        {adding && (
          // Not a nested form: the button sends the two fields with the server action directly.
          <div className="flex flex-wrap items-end gap-2 rounded-lg border p-3">
            <label className="flex min-w-40 flex-1 flex-col gap-1 text-xs">
              {t("newType.name")}
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                maxLength={40}
              />
            </label>
            <label className="flex w-24 flex-col gap-1 text-xs">
              {t("newType.points")}
              <Input
                type="number"
                min={0.5}
                max={99}
                step={0.5}
                dir="ltr"
                value={newPoints}
                onChange={(e) => setNewPoints(e.target.value)}
              />
            </label>
            <Button
              type="button"
              size="sm"
              disabled={savingType || !newName.trim()}
              onClick={saveType}
            >
              {t("newType.save")}
            </Button>
            {typeError && (
              <p role="alert" className="text-destructive w-full text-xs">
                {typeError}
              </p>
            )}
          </div>
        )}
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="priority">{t("priority")}</Label>
          <select
            id="priority"
            name="priority"
            defaultValue={initial?.priority ?? "medium"}
            className={`${field} h-8`}
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {t(`priorities.${p}`)}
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
      <div className="flex flex-col gap-2">
        <Label htmlFor="repeat">{t("repeat")}</Label>
        <select
          id="repeat"
          name="repeat"
          defaultValue={initial?.repeat ?? ""}
          className={`${field} h-8`}
        >
          <option value="">{t("repeats.none")}</option>
          {REPEATS.map((r) => (
            <option key={r} value={r}>
              {t(`repeats.${r}`)}
            </option>
          ))}
        </select>
        <span className="text-muted-foreground text-xs">{t("repeatHint")}</span>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="drive_url">{t("driveUrl")}</Label>
        <Input
          id="drive_url"
          name="drive_url"
          type="url"
          dir="ltr"
          defaultValue={initial?.drive_url ?? ""}
          maxLength={500}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="description">{t("description")}</Label>
        <textarea
          id="description"
          name="description"
          rows={4}
          maxLength={4000}
          defaultValue={initial?.description ?? ""}
          className={`${field} py-2`}
        />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">{t("assignees")}</legend>
        <div className="grid max-h-56 grid-cols-1 gap-1 overflow-y-auto rounded-lg border p-3 sm:grid-cols-2">
          {people.map((p) => (
            <label key={p.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="assignees"
                value={p.id}
                defaultChecked={initial?.assigneeIds.includes(p.id)}
              />
              {p.name}
            </label>
          ))}
        </div>
      </fieldset>
      {state.error && (
        <p role="alert" className="text-destructive text-sm">
          {t(`error.${state.error}`)}
        </p>
      )}
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? t("saving") : t("save")}
      </Button>
    </form>
  );
}
