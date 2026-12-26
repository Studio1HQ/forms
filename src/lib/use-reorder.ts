import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";
import { flushSync } from "react-dom";

/** How far the pointer goes before a press becomes a drag. */
const SLACK = 4;
/** This close to the top or bottom of what is on the screen, the list scrolls along: slowly at first, up to SPEED pixels per millisecond at the edge. */
const EDGE = 140;
const SPEED = 1.6;
/** How far a card can be pulled past the first and last place. */
const OVERSHOOT = 12;
const GLIDE = { duration: 240, easing: "cubic-bezier(0.2, 0, 0, 1)" };

/** Where the pointer is, and how far below the top of the card it took hold. */
type Press = { id: string; startY: number; y: number; grab: number };
/** Tops and heights are measured once, from the start of what scrolls, so scrolling doesn't change them. */
type Drag = { scroller: Element; items: HTMLElement[]; tops: number[]; heights: number[]; from: number; to: number; room: number; frame: number; at: number; stop: () => void };

type Options = {
  /** A card is picked up. */
  onLift: (id: string) => void;
  /** It was let go. "to" is its new place, or null when it stays where it was. */
  onDrop: (id: string, to: number | null) => void;
  /** Its handle was pressed without dragging. */
  onPress: (id: string) => void;
};

/** What scrolls the list: a panel around it, or the whole page. */
function scrollerOf(element: Element): Element {
  for (let e = element.parentElement; e; e = e.parentElement) if (e.scrollHeight > e.clientHeight && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e;
  return document.scrollingElement!;
}

/**
 * Drag cards up and down a list by a handle. Each card has data-sort with its id.
 * While dragging, only the "translate" of the cards changes, straight on the page. React hears about it once, at the end.
 */
export function useReorder<T extends HTMLElement>({ onLift, onDrop, onPress }: Options) {
  const list = useRef<T>(null);
  const press = useRef<Press | null>(null);
  const drag = useRef<Drag | null>(null);
  const dragged = useRef(false);

  useEffect(() => () => drag.current?.stop(), []);

  const cards = () => [...(list.current?.querySelectorAll<HTMLElement>("[data-sort]") ?? [])];

  /** Makes a change, then lets every card glide from where it was seen to where it is now. "id" is the card on top. */
  function glide(id: string, change: () => void) {
    const before = new Map(cards().map((card) => [card, card.getBoundingClientRect().top]));
    const focused = document.activeElement;
    // First the sliding, then the shift itself, or taking the shift away would slide too.
    delete list.current?.dataset.sorting;
    for (const card of before.keys()) for (const running of card.getAnimations()) running.cancel();
    for (const card of before.keys()) {
      card.style.translate = "";
      delete card.dataset.held;
    }
    flushSync(change);
    // A card that changes places in the page loses the focus.
    if (focused instanceof HTMLElement && focused.isConnected && focused !== document.activeElement) focused.focus({ preventScroll: true });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const card of cards()) {
      const by = (before.get(card) ?? NaN) - card.getBoundingClientRect().top;
      const zIndex = card.dataset.sort === id ? 5 : 0;
      if (Math.abs(by) >= 1) card.animate({ translate: [`0 ${by}px`, "0 0"], zIndex: [zIndex, zIndex] }, GLIDE);
    }
  }

  function lift({ id }: Press) {
    dragged.current = true;
    flushSync(() => onLift(id));
    const items = cards();
    const from = items.findIndex((card) => card.dataset.sort === id);
    if (from < 0) return;
    // A card can be picked up while the last move is still settling.
    for (const card of items) for (const running of card.getAnimations()) running.finish();
    const boxes = items.map((card) => card.getBoundingClientRect());
    const held = items[from];
    const scroller = scrollerOf(held);
    const room = boxes[from].height + parseFloat(getComputedStyle(held).marginTop) + (parseFloat(getComputedStyle(list.current!).rowGap) || 0);
    held.dataset.held = "";
    list.current!.dataset.sorting = "";
    // Other shortcuts, such as undo, would change the list under the card.
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") finish(false);
    };
    window.addEventListener("keydown", onKey, true);
    drag.current = {
      scroller,
      items,
      tops: boxes.map((box) => box.top + scroller.scrollTop),
      heights: boxes.map((box) => box.height),
      from,
      to: from,
      room,
      at: performance.now(),
      frame: requestAnimationFrame(follow),
      stop: () => {
        if (drag.current) cancelAnimationFrame(drag.current.frame);
        window.removeEventListener("keydown", onKey, true);
        drag.current = null;
      },
    };
  }

  /** Runs once per frame while a card is held. */
  function follow(now: number) {
    const [d, p] = [drag.current, press.current];
    if (!d || !p) return;
    const { scroller, items, tops, heights, from, room } = d;
    const passed = Math.min(Math.max(now - d.at, 0), 32);
    d.at = now;

    // Only towards where the card is going, or picking up a card near an edge would scroll right away.
    const box = scroller === document.scrollingElement ? { top: 0, bottom: window.innerHeight } : scroller.getBoundingClientRect();
    const [above, below] = [p.y - box.top, box.bottom - p.y];
    const near = above < EDGE && p.y < p.startY ? above - EDGE : below < EDGE && p.y > p.startY ? EDGE - below : 0;
    if (near) scroller.scrollBy({ top: Math.sign(near) * Math.max(1, Math.min(1, Math.abs(near) / EDGE) ** 1.5 * SPEED * passed), behavior: "instant" });

    const last = items.length - 1;
    const height = heights[from];
    const top = Math.min(Math.max(p.y - p.grab + scroller.scrollTop, tops[0] - OVERSHOOT), tops[last] + heights[last] - height + OVERSHOOT);
    items[from].style.translate = `0 ${top - tops[from]}px`;

    // It takes another card's place once its leading edge is past the middle of it.
    const middle = (i: number) => tops[i] + heights[i] / 2;
    let to = from;
    while (to < last && top + height > middle(to + 1)) to++;
    while (to > 0 && top < middle(to - 1)) to--;
    if (to !== d.to) {
      d.to = to;
      items.forEach((card, i) => {
        if (i !== from) card.style.translate = i > from && i <= to ? `0 ${-room}px` : i < from && i >= to ? `0 ${room}px` : "";
      });
    }
    d.frame = requestAnimationFrame(follow);
  }

  function finish(keep: boolean) {
    const [d, p] = [drag.current, press.current];
    press.current = null;
    if (!d || !p) return;
    const { from, to } = d;
    d.stop();
    glide(p.id, () => onDrop(p.id, keep && to !== from ? to : null));
  }

  /** For the handle of a card. */
  const grip = (id: string) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0 || !e.isPrimary || drag.current) return;
      const card = e.currentTarget.closest("[data-sort]")!;
      dragged.current = false;
      press.current = { id, startY: e.clientY, y: e.clientY, grab: e.clientY - card.getBoundingClientRect().top };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const p = press.current;
      if (!p || !e.isPrimary) return;
      p.y = e.clientY;
      if (!drag.current && Math.abs(p.y - p.startY) > SLACK) lift(p);
    },
    onPointerUp: () => finish(true),
    onPointerCancel: () => finish(false),
    // Letting go also counts as a click. One from the keyboard has no detail.
    onClick: (e: MouseEvent<HTMLElement>) => {
      if (!dragged.current || !e.detail) onPress(id);
    },
  });

  return { list, grip, glide };
}
