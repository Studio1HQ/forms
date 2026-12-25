"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

/** Chooses the period a page covers. Each option is a link to the page for that period. */
export function RangePicker({ options, value }: { options: { href: string; label: string }[]; value: string }) {
  const router = useRouter();
  const [loading, start] = useTransition();
  return (
    <select aria-label="Period" aria-busy={loading} className="control w-auto" value={value} onChange={(e) => start(() => router.push(e.target.value, { scroll: false }))}>
      {options.map((o) => (
        <option key={o.href} value={o.href}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
