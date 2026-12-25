import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./glow.module.css";

const ICONS: Record<string, ReactNode> = {
  privacy: (
    <>
      <path d="M8 1.75 13 3.500v4c0 3.250-2.100 5.600-5 6.750-2.900-1.150-5-3.500-5-6.750v-4L8 1.750Z" />
      <path d="m5.900 7.900 1.500 1.500 2.800-2.900" />
    </>
  ),
  terms: (
    <>
      <path d="M9.250 1.750H4.500A1.250 1.250 0 0 0 3.250 3v10a1.250 1.250 0 0 0 1.250 1.250h7A1.250 1.250 0 0 0 12.750 13V5.250l-3.500-3.500Z" />
      <path d="M9.250 1.750v3.500h3.500M5.750 8.250h4.500M5.750 11h3" />
    </>
  ),
  docs: (
    <>
      <path d="M8 4.250C6.900 3.200 5.300 2.750 1.750 2.750v9.500c3.550 0 5.150.450 6.250 1.500 1.100-1.050 2.700-1.500 6.250-1.500v-9.500C10.700 2.750 9.100 3.200 8 4.250Z" />
      <path d="M8 4.250v9.500" />
    </>
  ),
};

export function SiteLinks() {
  return (
    <nav className={styles.links} aria-label="Legal and docs">
      {[
        ["privacy", "Privacy"],
        ["terms", "Terms"],
        ["docs", "Docs"],
      ].map(([id, label]) => (
        <Link key={id} href={`/${id}`}>
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {ICONS[id]}
          </svg>
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** "dark" keeps the light logo on pages that are black at every size. */
export function MakerLogo({ dark = false }: { dark?: boolean }) {
  return (
    <a href="https://www.studio1hq.com" className={styles.maker} data-dark={dark}>
      A product by
      <picture>
        {!dark && <source srcSet="/studio1-orange.svg" media="(max-aspect-ratio: 1/1)" />}
        <img src="/studio1-orange-on-dark.svg" alt="Studio1" width={92} height={22} />
      </picture>
    </a>
  );
}

/** The bottom of the landing, login and Register interest pages. */
export function Maker() {
  return (
    <footer className={styles.footer}>
      <SiteLinks />
      <MakerLogo />
    </footer>
  );
}
