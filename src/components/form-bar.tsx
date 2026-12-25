import Link from "next/link";
import type { ReactNode } from "react";
import { StatusLabel, type FormStatus } from "./status-label";

type Tab = "questions" | "share" | "referrals" | "responses";
type Props = { id: string; title: string; status: FormStatus; tab: Tab; children?: ReactNode };

const TABS: { key: Tab; label: string; path: string }[] = [
  { key: "questions", label: "Questions", path: "" },
  { key: "share", label: "Share", path: "/share" },
  { key: "referrals", label: "Referrals", path: "/referrals" },
  { key: "responses", label: "Responses", path: "/responses" },
];

/** The top bar shared by every page about one form. */
export function FormBar({ id, title, status, tab, children }: Props) {
  return (
    <header className="sticky top-0 z-10 border-b border-hair bg-surface px-5 pt-3 sm:px-6">
      <div className="flex min-h-10 flex-wrap items-center gap-x-4 gap-y-2">
        <p className="max-w-[60vw] min-w-0 truncate font-medium sm:max-w-sm">{title}</p>
        <StatusLabel status={status} />
        <div className="ml-auto flex flex-wrap items-center gap-2">{children}</div>
      </div>
      <nav aria-label="Form" className="mt-1 flex justify-between text-sm sm:justify-start sm:gap-6">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/forms/${id}${t.path}`}
            aria-current={t.key === tab ? "page" : undefined}
            className={`border-b-2 py-3 ${t.key === tab ? "border-ink" : "border-transparent text-dim hover:text-ink"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
