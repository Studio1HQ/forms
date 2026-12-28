"use client";

import { useId, useState, type CSSProperties, type PointerEvent } from "react";
import styles from "./line-chart.module.css";

const number = new Intl.NumberFormat("en");

export type Point = { key: string | number; count: number; /** Shown beside the count when pointed at. */ name: string; /** Its name under the chart, if it has one. */ tick?: string };

/** The pieces of a smooth line through the points. Between two points it never goes above or below both, so it can't show less than nothing. */
function curve(points: { x: number; y: number }[]) {
  const slopes = points.slice(1).map(({ x, y }, i) => (y - points[i].y) / (x - points[i].x));
  const tangents = points.map((_, i) => {
    const [before, after] = [slopes[i - 1] ?? slopes[i], slopes[i] ?? slopes[i - 1]];
    return before * after > 0 ? (2 * before * after) / (before + after) : 0;
  });
  return points.slice(1).map(({ x, y }, i) => {
    const from = points[i];
    const third = (x - from.x) / 3;
    return `C${from.x + third} ${from.y + tangents[i] * third} ${x - third} ${y - tangents[i + 1] * third} ${x} ${y}`;
  });
}

/** Counts over time, one for each hour or day. The last one isn't over yet, so the line to it is dotted. */
export function LineChart({ points, unit }: { points: Point[]; unit: "view" | "response" }) {
  const [active, setActive] = useState<number | null>(null);
  const wash = useId();
  const last = points.length - 1;
  const most = Math.max(...points.map((point) => point.count), 1);
  // A round number, and an even one, so the line halfway up is a whole number too.
  const power = 10 ** Math.floor(Math.log10(most));
  const top = [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10].map((n) => n * power).find((n) => n >= most && n % 2 === 0)!;
  const places = points.map((point, i) => ({ x: (i / last) * 100, y: 100 - (point.count / top) * 100 }));
  const pieces = curve(places);
  const start = `M0 ${places[0].y}`;
  // The chart can get shorter while someone points at its end.
  const at = Math.min(active ?? last, last);
  const shown = points[at];
  const place = places[at];

  function pick(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    setActive(Math.max(0, Math.min(last, Math.round(((event.clientX - box.left) / box.width) * last))));
  }

  return (
    <div className={styles.chart}>
      <div className={styles.values} aria-hidden="true">
        {[top, top / 2, 0].map((value) => (
          <span key={value}>{number.format(value)}</span>
        ))}
      </div>
      <div
        className={styles.plot}
        style={{ "--x": `${place.x}%`, "--y": `${place.y}%` } as CSSProperties}
        role="img"
        aria-label={points.filter((point) => point.count).map((point) => `${point.name}: ${point.count}`).join(", ") || `No ${unit}s`}
        onPointerDown={pick}
        onPointerMove={pick}
        onPointerLeave={() => setActive(null)}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <linearGradient id={wash} x2="0" y2="1">
            <stop stopColor="var(--series)" stopOpacity="0.2" />
            <stop offset="1" stopColor="var(--series)" stopOpacity="0.02" />
          </linearGradient>
          <path d={`${start}${pieces.join("")}V100H0Z`} fill={`url(#${wash})`} />
          <path className={styles.line} d={`${start}${pieces.slice(0, -1).join("")}`} />
          <path className={styles.line} strokeDasharray="1 6" d={`M${places[last - 1].x} ${places[last - 1].y}${pieces[last - 1]}`} />
        </svg>
        {active !== null && <i className={styles.guide} />}
        <i className={styles.dot} />
        {active !== null && (
          <p className={styles.tip} data-left={place.x > 50 || undefined}>
            <b>
              {number.format(shown.count)} {unit}
              {shown.count === 1 ? "" : "s"}
            </b>
            {shown.name}
          </p>
        )}
      </div>
      <div className={styles.ticks} aria-hidden="true">
        {points.map(
          ({ key, tick }, i) =>
            tick && (
              <span key={key} style={{ left: `${places[i].x}%` }} data-edge={!i ? "start" : i === last ? "end" : undefined}>
                {tick}
              </span>
            ),
        )}
      </div>
    </div>
  );
}
