"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import type { TaskStatus } from "./constants";

/** Where a dragged card would land: a column and a place among the other cards in it. */
export type DropAt = { col: TaskStatus; index: number };

const HOLD_MS = 350; // touch: hold this long before the card lifts (a quicker swipe scrolls)
const SLOP = 8; // px a finger may wander while holding; a mouse lifts the card after this
const EDGE = 48; // px from an edge where the board or the page scrolls by itself
const STEP = 10; // px scrolled per frame near an edge

/**
 * Card drag for mouse and touch with pointer events (no library). A mouse lifts the card once it
 * moves a few pixels; a finger lifts it after a short hold. A copy of the card follows the
 * pointer while the card itself stays in place; columns and cards carry `data-col` / `data-card`.
 * `onDrop` gets `settle`, which removes the copy, so the caller can run it inside a view
 * transition and the card slides from the pointer to its new place.
 */
export function useCardDrag({
  scroller,
  canDrop,
  onDrop,
}: {
  scroller: RefObject<HTMLElement | null>;
  canDrop: (from: TaskStatus, to: TaskStatus) => boolean;
  onDrop: (
    id: string,
    from: TaskStatus,
    at: DropAt | null,
    settle: () => void,
  ) => void;
}) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [target, setTarget] = useState<DropAt | null>(null);
  const abort = useRef<(() => void) | null>(null);
  const lifted = useRef(false);
  useEffect(() => () => abort.current?.(), []);

  // A drag can outlive a render: when the board is refreshed mid-drag (a live update from someone
  // else), the drop must use the board as it is now, not as it was when the pointer went down.
  const latest = useRef({ canDrop, onDrop });
  useEffect(() => {
    latest.current = { canDrop, onDrop };
  });

  // Once a card is lifted the finger moves the card, not the page. The browser only lets a
  // listener block scrolling if it was there when the touch began, so it stays on the board.
  useEffect(() => {
    const board = scroller.current;
    const noScroll = (ev: TouchEvent) => {
      if (lifted.current) ev.preventDefault();
    };
    board?.addEventListener("touchmove", noScroll, { passive: false });
    return () => board?.removeEventListener("touchmove", noScroll);
  }, [scroller]);

  const onPointerDown = (
    e: ReactPointerEvent<HTMLElement>,
    id: string,
    from: TaskStatus,
  ) => {
    // Buttons on the card keep working as buttons.
    if (
      e.button !== 0 ||
      abort.current ||
      (e.target as Element).closest("button")
    )
      return;
    const card = e.currentTarget;
    const pointer = e.pointerId;
    const mouse = e.pointerType === "mouse";
    if (mouse) e.preventDefault(); // no text selection and no native link drag
    const start = { x: e.clientX, y: e.clientY };
    const at = { ...start };
    const grab = { x: 0, y: 0 };
    let copy: HTMLElement | null = null;
    let drop: DropAt | null = null;
    let frame = 0;
    let moved = true;

    const lift = () => {
      const r = card.getBoundingClientRect();
      grab.x = at.x - r.left;
      grab.y = at.y - r.top;
      copy = card.cloneNode(true) as HTMLElement;
      copy.setAttribute("aria-hidden", "true");
      copy.classList.add("drag-copy");
      Object.assign(copy.style, {
        position: "fixed",
        left: "0",
        top: "0",
        width: `${r.width}px`,
        margin: "0",
        zIndex: "50",
        pointerEvents: "none",
      });
      document.body.append(copy);
      lifted.current = true;
      setDragging(id);
      frame = requestAnimationFrame(tick);
    };
    const hold = mouse ? 0 : window.setTimeout(lift, HOLD_MS);

    const locate = () => {
      const col = document
        .elementFromPoint(at.x, at.y)
        ?.closest<HTMLElement>("[data-col]");
      const to = col?.dataset.col as TaskStatus | undefined;
      let next: DropAt | null = null;
      if (col && to && latest.current.canDrop(from, to)) {
        const index = [...col.querySelectorAll<HTMLElement>("[data-card]")]
          .filter((c) => c.dataset.card !== id)
          .filter((c) => {
            const r = c.getBoundingClientRect();
            return r.top + r.height / 2 < at.y;
          }).length;
        next = { col: to, index };
      }
      if (next?.col !== drop?.col || next?.index !== drop?.index) {
        drop = next;
        setTarget(next);
      }
    };

    const tick = () => {
      if (!copy) return;
      copy.style.transform = `translate(${at.x - grab.x}px, ${at.y - grab.y}px) rotate(1.5deg)`;
      const board = scroller.current;
      const box = board?.getBoundingClientRect();
      if (board && box && at.x < box.left + EDGE) board.scrollLeft -= STEP;
      else if (board && box && at.x > box.right - EDGE)
        board.scrollLeft += STEP;
      else if (at.y < EDGE) window.scrollBy(0, -STEP);
      else if (at.y > window.innerHeight - EDGE) window.scrollBy(0, STEP);
      else if (!moved) {
        frame = requestAnimationFrame(tick);
        return;
      }
      moved = false;
      locate();
      frame = requestAnimationFrame(tick);
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointer) return;
      at.x = ev.clientX;
      at.y = ev.clientY;
      moved = true;
      if (copy) return;
      if (Math.hypot(at.x - start.x, at.y - start.y) <= SLOP) return;
      if (mouse) lift();
      else stop(); // the finger moved before the hold ended: it is a scroll
    };
    const onUp = (ev: PointerEvent) => ev.pointerId === pointer && end(true);
    const onCancel = (ev: PointerEvent) =>
      ev.pointerId === pointer && end(false);
    // A long press must not open the browser's link menu.
    const noMenu = (ev: Event) => ev.preventDefault();

    const stop = () => {
      window.clearTimeout(hold);
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("contextmenu", noMenu);
      lifted.current = false;
      abort.current = null;
    };

    const end = (dropped: boolean) => {
      stop();
      const placed = copy;
      if (!placed) return;
      // The release ends in a click on whatever is under the pointer; it must not open a task.
      const swallow = (ev: MouseEvent) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      window.addEventListener("click", swallow, true);
      window.setTimeout(
        () => window.removeEventListener("click", swallow, true),
        mouse ? 0 : 400,
      );
      latest.current.onDrop(id, from, dropped ? drop : null, () => {
        placed.remove();
        setDragging(null);
        setTarget(null);
      });
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("contextmenu", noMenu);
    abort.current = () => {
      stop();
      copy?.remove();
    };
  };

  return { dragging, target, onPointerDown };
}
