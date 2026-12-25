import Link from "next/link";
import type { ReactNode } from "react";
import { StatusLabel, type FormStatus } from "./status-label";

type Tab = "questions" | "share" | "referrals" | "responses";
type Props = { id: string; title: string; status: FormStatus; tab: Tab; /** False for admins, who only see responses. */ owner?: boolean; children?: ReactNode };

const TABS: { key: Tab; label: string; path: string }[] = [
  { key: "questions", label: "Questions", path: "" },
  { key: "share", label: "Share", path: "/share" },
  { key: "referrals", label: "Referrals", path: "/referrals" },
  { key: "responses", label: "Responses", path: "/responses" },
];

/** The top bar shared by every page about one form. */
export function FormBar({ id, title, status, tab, owner = true, children }: Props) {
  return (
    <header className="@container sticky top-0 z-10 border-b border-hair bg-surface px-5 sm:px-6">
      {/* One line where it fits. On narrow screens the tabs move below. */}
      <div className="flex flex-wrap items-center gap-x-4 pt-3 @min-[60rem]:min-h-14 @min-[60rem]:flex-nowrap @min-[60rem]:pt-0">
        <p className="max-w-[60vw] min-w-0 truncate font-medium sm:max-w-sm @min-[60rem]:max-w-48" title={title}>
          {title}
        </p>
        <StatusLabel status={status} />
        <nav
          aria-label="Form"
          className="order-last mt-1 flex basis-full justify-between text-sm sm:justify-start sm:gap-6 @min-[60rem]:order-none @min-[60rem]:mt-0 @min-[60rem]:ml-2 @min-[60rem]:basis-auto @min-[60rem]:gap-5 @min-[60rem]:self-stretch"
        >
          {TABS.filter((t) => owner || t.key === "responses").map((t) => (
            <Link
              key={t.key}
              href={`/forms/${id}${t.path}`}
              aria-current={t.key === tab ? "page" : undefined}
              className={`flex items-center border-y-2 border-t-transparent py-3 @min-[60rem]:py-0 ${t.key === tab ? "border-b-ink" : "border-b-transparent text-dim hover:text-ink"}`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex min-h-10 flex-wrap items-center gap-2 @min-[60rem]:flex-none @min-[60rem]:flex-nowrap">{children}</div>
      </div>
    </header>
  );
}
