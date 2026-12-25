"use client";

import { useState, useSyncExternalStore } from "react";
import type { Range } from "@/lib/views";
import charts from "./charts.module.css";
import styles from "./insights.module.css";

const HOUR = 3_600_000;
const SIZE: Record<Range, number> = { "24h": 24, "7d": 168, "30d": 30, "90d": 90 };
const number = new Intl.NumberFormat("en");
const date = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });
const hour = new Intl.DateTimeFormat("en", { hour: "numeric" });
const views = (n: number) => `${number.format(n)} ${n === 1 ? "view" : "views"}`;
const never = () => () => {};

/** One column per hour or day of the viewer's own time zone, the newest on the right. */
function columns(slots: [number, number][], slot: number, range: Range, now: number) {
  const size = SIZE[range];
  const hourly = range === "24h" || range === "7d";
  const counts = Array.from({ length: size }, () => 0);
  let starts: Date[];
  if (hourly) {
    const last = new Date(now);
    last.setMinutes(0, 0, 0);
    const first = last.getTime() - (size - 1) * HOUR;
    starts = counts.map((_, i) => new Date(first + i * HOUR));
    for (const [at, count] of slots) {
      const i = Math.floor((at * slot * 1000 - first) / HOUR);
      if (i >= 0 && i < size) counts[i] += count;
    }
  } else {
    const today = new Date(now);
    starts = counts.map((_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - (size - 1 - i)));
    const place = new Map(starts.map((start, i) => [start.toDateString(), i]));
    for (const [at, count] of slots) {
      const i = place.get(new Date(at * slot * 1000).toDateString());
      if (i !== undefined) counts[i] += count;
    }
  }
  return starts.map((start, i) => {
    const name = hourly ? `${date.format(start)}, ${hour.format(start)}` : date.format(start);
    // Where the axis names this column: day starts and every sixth hour, or every week or fortnight.
    const back = size - 1 - i;
    const tick =
      range === "24h" ? (start.getHours() === 0 ? date.format(start) : start.getHours() % 6 === 0 ? hour.format(start) : "")
      : range === "7d" ? (start.getHours() === 0 ? date.format(start) : "")
      : back % (range === "30d" ? 7 : 15) === 0 ? date.format(start) : "";
    return { key: start.getTime(), name, count: counts[i], tick, at: ((hourly ? i : i + 0.5) / size) * 100 };
  });
}

/** Views over time. The server sends counts for short pieces of time, and the hours and days are worked out here. */
export function ViewsChart({ slots, slot, range }: { slots: [number, number][]; slot: number; range: Range }) {
  // Hours and days depend on the viewer's time zone, which the server doesn't know.
  const ready = useSyncExternalStore(never, () => true, () => false);
  const [now] = useState(() => Date.now());
  const [active, setActive] = useState<number | null>(null);
  if (!ready) return <div className={charts.plot} role="status" aria-label="Loading the chart" />;

  const bars = columns(slots, slot, range, now);
  const most = Math.max(...bars.map((b) => b.count));
  // An even number, so the line halfway up is a whole number too.
  const power = 10 ** Math.floor(Math.log10(Math.max(most, 1)));
  const top = [2, 4, 6, 8, 10].map((n) => n * power).find((n) => n >= most)!;
  const shown = active === null ? null : bars[active];
  const middle = active === null ? 0 : ((active + 0.5) / bars.length) * 100;

  return (
    <>
      <div className={charts.plot}>
        {[top, top / 2, 0].map((value) => (
          <div key={value} className={charts.line} style={{ bottom: `${(value / top) * 100}%` }}>
            <span>{number.format(value)}</span>
          </div>
        ))}
        <div
          className={`${charts.columns} ${styles.columns}`}
          data-dense={bars.length > 90 || undefined}
          role="img"
          aria-label={bars.filter((b) => b.count).map((b) => `${b.name}: ${b.count}`).join(", ") || "No views in this period"}
          onPointerLeave={() => setActive(null)}
        >
          {bars.map((bar, i) => (
            <div key={bar.key} className={charts.column} onPointerEnter={() => setActive(i)}>
              {bar.count > 0 && <i style={{ height: `${(bar.count / top) * 100}%` }} />}
            </div>
          ))}
        </div>
        {shown && (
          // Slides with the pointer, and stops at the edges of the chart.
          <p className={styles.tip} style={{ left: `${middle}%`, transform: `translateX(-${middle}%)` }}>
            <b>{views(shown.count)}</b>
            {shown.name}
          </p>
        )}
      </div>
      <div className={styles.ticks} aria-hidden="true">
        {bars
          .filter((bar) => bar.tick)
          .map((bar) => (
            <span key={bar.key} style={{ left: `${bar.at}%` }} data-edge={bar.at < 4 ? "start" : bar.at > 96 ? "end" : undefined}>
              {bar.tick}
            </span>
          ))}
      </div>
    </>
  );
}
