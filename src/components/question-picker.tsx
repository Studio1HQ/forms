"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

/** Goes to another question's answers. */
export function QuestionPicker({ options, value }: { options: { href: string; label: string }[]; value: string }) {
  const router = useRouter();
  const [loading, start] = useTransition();
  return (
    <select aria-label="Question" data-going={loading || undefined} className="control min-w-0 flex-1" value={value} onChange={(e) => start(() => router.push(e.target.value, { scroll: false }))}>
      {options.map((o) => (
        <option key={o.href} value={o.href}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
