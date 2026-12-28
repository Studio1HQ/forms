"use client";

import { useSyncExternalStore } from "react";
import type { Range } from "@/lib/views";
import { LineChart, type Point } from "./line-chart";
import styles from "./line-chart.module.css";

const HOUR = 3_600_000;
/** How many hours or days each chart goes back, and how many of them lie between two names under it. */
const POINTS: Record<Range, { back: number; step: number }> = {
  "24h": { back: 24, step: 6 },
  "7d": { back: 7, step: 1 },
  "30d": { back: 30, step: 6 },
  "90d": { back: 90, step: 15 },
};
const weekday = new Intl.DateTimeFormat("en", { weekday: "short" });
const date = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });
const day = new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" });
const hour = new Intl.DateTimeFormat("en", { hour: "numeric" });
const never = () => () => {};

/** One point for each hour or day of the viewer's own time zone, the newest last. The first and the last are only partly in the range. */
function count(slots: [number, number][], slot: number, range: Range, now: number): Point[] {
  const { back: first, step } = POINTS[range];
  const hourly = range === "24h";
  const today = new Date(now);
  const thisHour = new Date(now).setMinutes(0, 0, 0);
  const key = (at: Date) => (hourly ? String(new Date(at).setMinutes(0, 0, 0)) : at.toDateString());
  const counts = new Map<string, number>();
  for (const [at, views] of slots) {
    const its = key(new Date(at * slot * 1000));
    counts.set(its, (counts.get(its) ?? 0) + views);
  }
  const short = hourly ? hour : range === "7d" ? weekday : date;
  return Array.from({ length: first + 1 }, (_, i) => {
    const back = first - i;
    const start = hourly ? new Date(thisHour - back * HOUR) : new Date(today.getFullYear(), today.getMonth(), today.getDate() - back);
    const point = { key: start.getTime(), count: counts.get(key(start)) ?? 0 };
    if (!back) return { ...point, name: hourly ? "This hour so far" : "Today so far", tick: hourly ? "Now" : "Today" };
    return { ...point, name: hourly ? `${date.format(start)}, ${hour.format(start)}` : day.format(start), tick: back % step ? "" : short.format(start) };
  });
}

/** Views over time. The server sends counts for short pieces of time, and the hours and days are worked out here. "now" is when it counted them. */
export function ViewsChart({ slots, slot, range, now }: { slots: [number, number][]; slot: number; range: Range; now: number }) {
  // Hours and days depend on the viewer's time zone, which the server doesn't know.
  const ready = useSyncExternalStore(never, () => true, () => false);
  if (!ready) return <div className={styles.chart} role="status" aria-label="Loading the chart" />;
  return <LineChart points={count(slots, slot, range, now)} unit="view" />;
}
