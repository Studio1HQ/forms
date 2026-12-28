"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};
const here = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const formats = new Map<string, Intl.DateTimeFormat>();
const YEAR = 365 * 86_400_000;

function formatIn(timeZone: string, short: boolean) {
  const key = `${timeZone} ${short}`;
  const format = formats.get(key) ?? new Intl.DateTimeFormat("en", { ...(short ? { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" } : { dateStyle: "medium", timeStyle: "short" }), timeZone });
  formats.set(key, format);
  return format;
}

const isRecent = (time: Date) => Date.now() - time.getTime() < YEAR;

/** A moment in the reader's own time zone, which shows when they point at it. The server doesn't know the zone, so until the page is ready the time is in UTC and says so. "short" leaves out the year of times in the last twelve months. */
export function LocalTime({ at, short = false }: { at: string; short?: boolean }) {
  const zone = useSyncExternalStore(never, here, () => "UTC");
  const time = new Date(at);
  return (
    <time dateTime={at} title={zone}>
      {formatIn(zone, short && isRecent(time)).format(time)}
      {zone === "UTC" && " UTC"}
    </time>
  );
}
