import Link from "next/link";
import styles from "./glow.module.css";
import { Studio1Logo } from "./studio1-logo";

const LINKS = [
  ["/privacy", "Privacy"],
  ["/terms", "Terms"],
  ["/docs", "Docs"],
];

export function MakerLogo() {
  return (
    <a href="https://www.studio1hq.com" className={styles.maker}>
      A product by
      <Studio1Logo />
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
