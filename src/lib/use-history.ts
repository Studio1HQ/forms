import { useState } from "react";

/** Changes closer together than this are undone in one go, so a typed word is one step. */
const PAUSE = 600;
const STEPS = 100;

/** "at" is when the last change was typed, or 0 if it was something else. */
type History<T> = { past: T[]; now: T; future: T[]; at: number };

/** A value that remembers its earlier versions. "isTyping" tells edits to text from adding, moving or deleting something. */
export function useHistory<T extends object>(initial: T, isTyping: (before: T, after: T) => boolean) {
  const [{ past, now, future }, setHistory] = useState<History<T>>({ past: [], now: initial, future: [], at: 0 });

  function change(next: T | ((now: T) => T)) {
    const at = Date.now();
    setHistory((h) => {
      const now = typeof next === "function" ? next(h.now) : next;
      const typing = isTyping(h.now, now);
      const same = typing && h.past.length > 0 && at - h.at < PAUSE;
      return { past: same ? h.past : [...h.past, h.now].slice(-STEPS), now, future: [], at: typing ? at : 0 };
    });
  }
  /** For what follows from a change instead of being one: undoing skips it. */
  const amend = (next: (now: T) => T) => setHistory((h) => ({ ...h, now: next(h.now) }));
  const undo = () =>
    setHistory((h) => (h.past.length ? { past: h.past.slice(0, -1), now: h.past[h.past.length - 1], future: [h.now, ...h.future], at: 0 } : h));
  const redo = () => setHistory((h) => (h.future.length ? { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1), at: 0 } : h));

  return { now, change, amend, undo, redo, canUndo: past.length > 0, canRedo: future.length > 0 };
}
