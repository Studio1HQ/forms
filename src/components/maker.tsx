import Link from "next/link";
import styles from "./glow.module.css";

const LINKS = [
  ["/privacy", "Privacy"],
  ["/terms", "Terms"],
  ["/docs", "Docs"],
];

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
      <nav className={styles.links} aria-label="Legal and docs">
        {LINKS.map(([href, label]) => (
          <Link key={href} href={href} prefetch>
            {label}
          </Link>
        ))}
      </nav>
      <MakerLogo />
    </footer>
  );
}
