"use client";

import { Fragment, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { CalendarDays, CircleCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Initials, Stack, type Face } from "@/components/initials";
import { cn } from "@/lib/utils";
import { moveTask } from "./actions";
import { STATUSES, canMove, type TaskStatus } from "./constants";
import { PriorityPill } from "./priority-pill";
import { useCardDrag, type DropAt } from "./use-card-drag";
import { Joined } from "@/components/bidi";

export type BoardTask = {
  id: string;
  title: string;
  status: TaskStatus;
  priority: string;
  /** ISO date, for comparing. */
  due: string | null;
  /** The same date written out ("20 Nov"), formatted on the server. */
  dueLabel: string | null;
  round: number;
  position: number;
  project: string;
  client: string;
  people: Face[];
};

type Place = { status: TaskStatus; position: number };

// One-tap action per column, next to drag (mouse) and long-press drag (touch).
const NEXT: Partial<Record<TaskStatus, { to: TaskStatus; label: string }>> = {
  todo: { to: "in_progress", label: "start" },
  in_progress: { to: "in_review", label: "sendReview" },
  changes_requested: { to: "in_progress", label: "resume" },
};
const pillButton =
  "border-input hover:bg-muted flex h-9 items-center justify-center rounded-full border px-3 text-xs font-medium";

/**
 * Runs a board change so cards slide to their new places (View Transitions). Instant on weak
 * devices and with reduced motion (both set data-lite), and where the browser has no support.
 */
function slide(change: () => void) {
  if (
    typeof document.startViewTransition === "function" &&
    !document.documentElement.hasAttribute("data-lite")
  )
    document.startViewTransition(() => flushSync(change));
  else change();
}

export function Board({
  tasks,
  manage,
  approve,
}: {
  tasks: BoardTask[];
  manage: boolean;
  approve: boolean;
}) {
  const t = useTranslations("Tasks");
  // Moves shown before the server confirms them. Fresh data from the server replaces them.
  const [moved, setMoved] = useState<Record<string, Place>>({});
  const [shown, setShown] = useState(tasks);
  if (shown !== tasks) {
    setShown(tasks);
    setMoved({});
  }
  const items = tasks.map((x) => ({ ...x, ...moved[x.id] }));
  const column = (col: TaskStatus) =>
    items
      .filter((x) => x.status === col)
      .sort((a, b) => a.position - b.position);

  const [, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const [justDone, setJustDone] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  /** Shows the card at `place` at once, then saves `change`; a failed save puts it back. */
  const save = (
    id: string,
    from: TaskStatus,
    place: Place,
    change: { status?: TaskStatus; position?: number },
    settle?: () => void,
  ) => {
    setFailed(false);
    slide(() => {
      settle?.();
      setMoved((m) => ({ ...m, [id]: place }));
    });
    if (place.status === "done" && from !== "done") {
      setJustDone(id);
      window.setTimeout(() => setJustDone((d) => (d === id ? null : d)), 1200);
    }
    start(async () => {
      // A dropped connection fails the same way as a refused move: message, card goes back.
      const saved = await moveTask(id, change).then(
        (r) => r.ok,
        () => false,
      );
      if (!saved) {
        setFailed(true);
        setMoved((m) => {
          const rest = { ...m };
          delete rest[id];
          return rest;
        });
      }
    });
  };

  // Tap button: the card goes to the top of the next column (the database does the same).
  const advance = (id: string, from: TaskStatus, to: TaskStatus) => {
    const top = column(to)[0]?.position ?? 0;
    save(id, from, { status: to, position: top - 1 }, { status: to });
  };

  const drop = (
    id: string,
    from: TaskStatus,
    at: DropAt | null,
    settle: () => void,
  ) => {
    const here = column(from).findIndex((x) => x.id === id);
    // Dropped outside a column, or back on its own place: the card slides home.
    if (!at || (at.col === from && at.index === here)) return slide(settle);
    const others = column(at.col).filter((x) => x.id !== id);
    const before = others[at.index - 1]?.position;
    const after = others[at.index]?.position;
    let position =
      before === undefined && after === undefined
        ? 0
        : before === undefined
          ? after! - 1
          : after === undefined
            ? before + 1
            : (before + after) / 2;
    // A card that changes column with its old number is put on top by the database (that is
    // how a tap moves it), so a drop always sends a new number, still between the neighbours.
    if (at.col !== from && position === column(from)[here].position)
      position += after === undefined ? 0.5 : (after - position) / 2;
    save(
      id,
      from,
      { status: at.col, position },
      at.col === from ? { position } : { status: at.col, position },
      settle,
    );
  };

  const { dragging, target, onPointerDown } = useCardDrag({
    scroller,
    // Inside its own column a card can always be moved; across columns the usual rules apply.
    canDrop: (from, to) => from === to || canMove(from, to, manage, approve),
    onDrop: drop,
  });

  const line = (
    <div aria-hidden className="bg-foreground/60 -my-1 h-0.5 rounded-full" />
  );

  return (
    <div className="flex flex-col gap-3">
      {failed && (
        <p role="alert" className="text-destructive text-sm">
          {t("moveFailed")}
        </p>
      )}
      <div
        ref={scroller}
        className={cn(
          "flex gap-3 overflow-x-auto pb-2 lg:grid lg:grid-cols-5 lg:overflow-visible",
          // Snapping would fight the board scrolling by itself during a drag.
          !dragging && "snap-x",
        )}
      >
        {STATUSES.map((col) => {
          const list = column(col);
          const over = target?.col === col;
          let slot = -1; // place among the cards other than the dragged one
          return (
            <section
              key={col}
              data-col={col}
              aria-label={t(`statuses.${col}`)}
              className={cn(
                "flex min-w-[17rem] snap-start flex-col gap-2.5 rounded-2xl p-1.5 ring-1 ring-transparent transition-[background-color,box-shadow] duration-150 lg:min-w-0",
                // The column the card will land in lights up while dragging over it.
                over && "bg-muted ring-foreground/25",
              )}
            >
              <h2 className="flex items-center justify-between gap-2 px-1 py-1 text-sm font-semibold">
                {t(`statuses.${col}`)}
                <span className="text-muted-foreground grid h-5 min-w-5 place-items-center rounded-full border px-1.5 text-[0.7rem] font-medium tabular-nums">
                  {list.length}
                </span>
              </h2>
              {list.map((x) => {
                const next = NEXT[x.status];
                if (x.id !== dragging) slot++;
                return (
                  <Fragment key={x.id}>
                    {over && x.id !== dragging && target.index === slot && line}
                    <article
                      data-card={x.id}
                      onPointerDown={(e) => onPointerDown(e, x.id, x.status)}
                      style={{
                        // While dragged, the moving copy carries the name, so it slides home.
                        viewTransitionName:
                          dragging === x.id ? undefined : `task-${x.id}`,
                        viewTransitionClass: "task-card",
                      }}
                      className={cn(
                        "bg-card relative flex cursor-grab flex-col gap-2.5 rounded-xl border p-3.5 text-sm transition-opacity duration-150 select-none [-webkit-touch-callout:none]",
                        // The card's place stays as a faint outline while it is dragged.
                        dragging === x.id && "border-dashed opacity-40",
                        // No card lifts under the pointer while one is being dragged.
                        !dragging && "lift",
                      )}
                    >
                      {justDone === x.id && (
                        <CircleCheck
                          aria-hidden
                          className="done-flash text-foreground pointer-events-none absolute end-2 top-2 size-5"
                        />
                      )}
                      <Link
                        href={`/tasks/${x.id}`}
                        draggable={false}
                        className="pe-5 font-semibold hover:underline"
                      >
                        {x.title}
                      </Link>
                      <div className="text-muted-foreground flex items-center gap-2 text-xs">
                        {x.client && <Initials name={x.client} plain />}
                        <span className="min-w-0 flex-1 truncate">
                          {<Joined parts={[x.client, x.project]} />}
                        </span>
                        <PriorityPill
                          priority={x.priority}
                          label={t(`priorities.${x.priority}`)}
                        />
                      </div>
                      <div className="text-muted-foreground flex items-center gap-3 text-xs">
                        {x.dueLabel && (
                          <span className="flex items-center gap-1">
                            <CalendarDays aria-hidden className="size-3.5" />
                            {x.dueLabel}
                          </span>
                        )}
                        <span>{t("round", { n: x.round })}</span>
                        <span className="ms-auto">
                          <Stack people={x.people} />
                        </span>
                      </div>
                      {next && canMove(x.status, next.to, manage, approve) && (
                        <button
                          type="button"
                          onClick={() => advance(x.id, x.status, next.to)}
                          className={pillButton}
                        >
                          {t(next.label)}
                        </button>
                      )}
                      {x.status === "in_review" && manage && (
                        <Link
                          href={`/tasks/${x.id}`}
                          draggable={false}
                          className={pillButton}
                        >
                          {t("review")}
                        </Link>
                      )}
                    </article>
                  </Fragment>
                );
              })}
              {over && target.index > slot && line}
              {list.length === 0 && !over && (
                <p className="text-muted-foreground rounded-xl border border-dashed px-3 py-6 text-center text-xs">
                  {t("emptyColumn")}
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
