import type { ReactNode } from "react";
import styles from "./doc-page.module.css";
import { Header } from "./header";
import { MakerLogo, SiteLinks } from "./maker";

export type DocSection = { id: string; title: string; body: ReactNode };

/** Long reading: the docs, the privacy policy and the terms. */
export function DocPage({ title, updated, intro, sections }: { title: string; updated?: string; intro: ReactNode; sections: DocSection[] }) {
  return (
    <>
      <Header />
      <div className={styles.page}>
        <nav className={styles.contents} aria-label="On this page">
          {sections.map(({ id, title }) => (
            <a key={id} href={`#${id}`}>
              {title}
            </a>
          ))}
        </nav>
        <main className={styles.body}>
          <h1 className="display">{title}</h1>
          {updated && <p className={styles.updated}>Last updated {updated}</p>}
          <p className={styles.intro}>{intro}</p>
          {sections.map(({ id, title, body }) => (
            <section key={id} id={id}>
              <h2>{title}</h2>
              {body}
            </section>
          ))}
        </main>
      </div>
      <footer className={styles.footer}>
        <SiteLinks />
        <MakerLogo dark />
      </footer>
    </>
  );
}
