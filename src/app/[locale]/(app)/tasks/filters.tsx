import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DUE, PRIORITIES, type TaskFilters } from "./constants";

const sel = "border-input bg-transparent h-9 rounded-full border px-3 text-sm";
type Option = { id: string; name: string };

/**
 * Plain GET form: every filter lives in the link, so a filtered view can be shared. Status and
 * the board/list switch are pills above it (page.tsx) and ride along as hidden fields.
 */
export async function Filters({
  f,
  active,
  projects,
  people,
}: {
  f: TaskFilters;
  /** Any filter set: shows "Clear filters". */
  active: boolean;
  projects: Option[];
  /** Staff only; employees see their own tasks anyway. */
  people: Option[] | null;
}) {
  const t = await getTranslations("Tasks");
  const select = (
    name: string,
    value: string | undefined,
    all: string,
    options: { value: string; label: string }[],
  ) => (
    <select
      name={name}
      defaultValue={value ?? ""}
      aria-label={all}
      className={sel}
    >
      <option value="">{all}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
  const ids = (list: Option[]) =>
    list.map((o) => ({ value: o.id, label: o.name }));

  return (
    <form className="flex flex-wrap items-center gap-2">
      {f.view === "list" && <input type="hidden" name="view" value="list" />}
      {f.status && <input type="hidden" name="status" value={f.status} />}
      <Input
        name="q"
        type="search"
        defaultValue={f.q}
        placeholder={t("filters.search")}
        aria-label={t("filters.search")}
        className="h-9 w-full rounded-full px-3.5 sm:w-56"
      />
      {select("project", f.project, t("allProjects"), ids(projects))}
      {select(
        "priority",
        f.priority,
        t("filters.anyPriority"),
        PRIORITIES.map((p) => ({ value: p, label: t(`priorities.${p}`) })),
      )}
      {select(
        "due",
        f.due,
        t("filters.anyDue"),
        DUE.map((d) => ({ value: d, label: t(`filters.due.${d}`) })),
      )}
      {people &&
        select("person", f.person, t("filters.anyPerson"), ids(people))}
      {/* The month a task was created. */}
      <Input
        name="month"
        type="month"
        dir="ltr"
        defaultValue={f.month ?? ""}
        aria-label={t("filters.month")}
        title={t("filters.month")}
        className="h-9 w-40 rounded-full px-3.5"
      />
      <button
        type="submit"
        className={buttonVariants({ variant: "outline", size: "pill" })}
      >
        {t("filter")}
      </button>
      {active && (
        <Link
          href={{
            pathname: "/tasks",
            query: f.view === "list" ? { view: f.view } : {},
          }}
          className={buttonVariants({ variant: "ghost", size: "pill" })}
        >
          {t("filters.clear")}
        </Link>
      )}
    </form>
  );
}
