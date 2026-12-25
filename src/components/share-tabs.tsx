import Link from "next/link";

const PAGES = [
  { path: "share", label: "Share" },
  { path: "referrals", label: "Referrals" },
] as const;

/** Sharing a form has two pages: its links, and the codes that count where people came from. */
export function ShareTabs({ id, page }: { id: string; page: (typeof PAGES)[number]["path"] }) {
  return (
    <nav aria-label="Share" className="mb-8 flex gap-2">
      {PAGES.map(({ path, label }) => (
        <Link key={path} href={`/forms/${id}/${path}`} aria-current={path === page ? "page" : undefined} className={`pill ${path === page ? "pill-solid" : ""}`}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
