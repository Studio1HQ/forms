"use client";

import { useState } from "react";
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

/** Parts of a whole. The list beside it has every number, and pointing at either one picks out the other. */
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
        {bars.map((bar, i) => (
          <li key={bar.label} data-active={active === i || undefined} onPointerEnter={() => setActive(bar.count ? i : null)}>
            <i style={{ background: SLICES[i] }} />
            <span>{bar.label}</span>
            <b>{number.format(bar.count)}</b>
            <em>{percent(bar.count, of)}</em>
          </li>
        ))}
      </ul>
    </div>
  );
}
