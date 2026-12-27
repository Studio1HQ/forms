"use client";

import { useState, useSyncExternalStore } from "react";
import { closesOf, endedBy, MOST_RESPONSES, type FormDoc } from "@/lib/form";

type Props = { doc: FormDoc; responses: number; onChange: (closes: FormDoc["closes"]) => void };

/** What a date box holds: a time on this device's clock, such as 2027-01-05T18:00. */
function boxed(iso: string | undefined) {
  if (!iso) return "";
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

const never = () => () => {};
const zoneHere = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * When the form stops by itself. A date or number on the way to being typed can be one that has passed already, such as
 * the year 2 on the way to 2027. So one that closes the form right now counts only once the box is left.
 */
export function ClosingPanel({ doc, responses, onChange }: Props) {
  // The server doesn't know this device's time zone.
  const zone = useSyncExternalStore(never, zoneHere, () => "");
  const { at, after } = closesOf(doc);
  const [date, setDate] = useState<string | null>(null);
  const [most, setMost] = useState<string | null>(null);
  const ended = endedBy(doc.closes ? { doc, responses } : { doc: {}, responses });

  const closing = (part: { at?: string; after?: number }) => {
    const next = { at, after, ...part };
    return next.at || next.after ? next : undefined;
  };
  function changeDate(value: string, left = false) {
    const time = new Date(value);
    const next = closing({ at: Number.isNaN(time.getTime()) ? undefined : time.toISOString() });
    if (left || !next?.at || time > new Date()) onChange(next);
    setDate(left ? null : value);
  }
  function changeMost(value: string, left = false) {
    const count = Math.min(MOST_RESPONSES, Math.floor(Number(value)) || 0);
    if (left || !count || count > responses) onChange(closing({ after: count > 0 ? count : undefined }));
    setMost(left ? null : value);
  }

  return (
    <fieldset className="space-y-3">
      <legend className="sr-only">Close the form by itself</legend>
      <h2 className="font-medium">Close the form by itself</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block">On this date</span>
          <input type="datetime-local" className="control" max="2099-12-31T23:59" value={date ?? (zone && boxed(at))} onChange={(e) => changeDate(e.target.value)} onBlur={(e) => date !== null && changeDate(e.target.value, true)} />
          {zone && <span className="mt-2 block text-dim">Your time ({zone.replaceAll("_", " ")})</span>}
        </label>
        <label className="block">
          <span className="mb-2 block">After this many responses</span>
          <input type="number" inputMode="numeric" min={1} max={MOST_RESPONSES} className="control" placeholder="No limit" value={most ?? after ?? ""} onChange={(e) => changeMost(e.target.value)} onBlur={(e) => most !== null && changeMost(e.target.value, true)} />
          <span className="mt-2 block text-dim">{responses.toLocaleString("en")} so far</span>
        </label>
      </div>
      <p role="status" className={ended ? "text-bad" : "text-dim"}>
        {ended === "date"
          ? "This date has passed, so nobody can answer the form."
          : ended === "limit"
            ? "The form has this many responses, so nobody else can answer it."
            : at || after
              ? "After that, people see that the form has closed."
              : "Leave both empty to keep it open until you stop it."}
      </p>
    </fieldset>
  );
}
