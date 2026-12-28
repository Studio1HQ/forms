"use client";

import { useState, type CSSProperties } from "react";
import { chartImage, percent, SLICES, type Chart } from "@/lib/chart-image";
import type { Bar } from "@/lib/summary";
import styles from "./charts.module.css";
import { IconButton } from "./icon-button";

const number = new Intl.NumberFormat("en");

/** Puts a chart on the clipboard as a picture. */
export function CopyChart({ chart }: { chart: Chart }) {
  const [state, setState] = useState("");
  async function copy() {
    try {
      // Safari wants the promise itself, while the press is still fresh.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": chartImage(chart) })]);
      setState("Copied");
    } catch {
      setState("Couldn't copy");
    }
    setTimeout(() => setState(""), 2000);
  }
  return (
    <span className={styles.copy}>
      <IconButton icon={state === "Copied" ? "copied" : "copy"} name={state || "Copy chart"} onClick={copy} />
      <span aria-live="polite" className="sr-only">
        {state}
      </span>
    </span>
  );
}

const SHOWN = 8;

/** One line for each choice that someone made: its name, a bar for its part of everyone who answered, and both numbers. Long lists open when asked. */
export function Bars({ bars, of }: { bars: Bar[]; of: number }) {
  const [all, setAll] = useState(false);
  const made = bars.filter((bar) => bar.count > 0);
  // One line more is shorter than a button for it.
  const short = made.length > SHOWN + 1;
  // On phones a name gets a line of its own, unless all of them are as short as "10".
  const narrow = made.every((bar) => bar.label.length < 4);
  return (
    <>
      <ul className={styles.bars} data-narrow={narrow || undefined}>
        {(short && !all ? made.slice(0, SHOWN) : made).map((bar) => (
          <li key={bar.label}>
            <span>{bar.label}</span>
            <i style={{ "--part": `${Math.min(100, (bar.count / of) * 100)}%` } as CSSProperties} aria-hidden="true" />
            <b>{number.format(bar.count)}</b>
            <em>{percent(bar.count, of)}</em>
          </li>
        ))}
      </ul>
      {short && (
        <button type="button" className={`${styles.more} text-link`} aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? "Show fewer" : `Show ${number.format(made.length - SHOWN)} more`}
        </button>
      )}
    </>
  );
}

/** A scale from its lowest value to its highest. A value that nobody chose keeps its place, so the shape stays true, but has no number. */
export function Scale({ bars, of }: { bars: Bar[]; of: number }) {
  const most = Math.max(1, ...bars.map((bar) => bar.count));
  return (
    <ol className={styles.scale}>
      {bars.map((bar) => (
        <li key={bar.label}>
          {bar.count > 0 && (
            <div>
              <b>{number.format(bar.count)}</b>
              <em>{percent(bar.count, of)}</em>
              <i style={{ "--part": bar.count / most } as CSSProperties} aria-hidden="true" />
            </div>
          )}
          <span>{bar.label}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * Parts of a whole. The list beside it has the numbers, and pointing at either one picks out the other. A choice that
 * nobody made is left out, and the others keep their colours once somebody makes it.
 */
export function Pie({ bars, of }: { bars: Bar[]; of: number }) {
  const [active, setActive] = useState<number | null>(null);
  const point = (turn: number) => `${(Math.sin(turn * Math.PI * 2) * 100).toFixed(3)} ${(-Math.cos(turn * Math.PI * 2) * 100).toFixed(3)}`;
  const slices = bars.map((bar, i) => {
    const from = bars.slice(0, i).reduce((sum, b) => sum + b.count, 0) / of;
    return { from, to: from + bar.count / of };
  });
  return (
    <div className={styles.pie} onPointerLeave={() => setActive(null)}>
      <svg viewBox="-102 -102 204 204" aria-hidden="true">
        {slices.map(({ from, to }, i) =>
          to - from >= 1 ? (
            <circle key={i} r="100" fill={SLICES[i]} />
          ) : (
            to > from && (
              <path
                key={i}
                d={`M0 0 L${point(from)} A100 100 0 ${to - from > 0.5 ? 1 : 0} 1 ${point(to)} Z`}
                fill={SLICES[i]}
                data-dim={(active !== null && active !== i) || undefined}
                onPointerEnter={() => setActive(i)}
              />
            )
          ),
        )}
      </svg>
      <ul>
        {bars.map(
          (bar, i) =>
            bar.count > 0 && (
              <li key={bar.label} data-active={active === i || undefined} onPointerEnter={() => setActive(i)}>
                <i style={{ background: SLICES[i] }} />
                <span>{bar.label}</span>
                <b>{number.format(bar.count)}</b>
                <em>{percent(bar.count, of)}</em>
              </li>
            ),
        )}
      </ul>
    </div>
  );
}
