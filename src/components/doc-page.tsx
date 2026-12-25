import type { ReactNode } from "react";
import styles from "./doc-page.module.css";
import { Header } from "./header";
import { LanguagePicker } from "./language-picker";
import { MakerLogo } from "./maker";
import { SocialLinks } from "./social-links";

export type DocSection = { id: string; title: string; body: ReactNode };
type Props = { title: string; updated?: string; intro: ReactNode; highlights: { title: string; text: string }[]; sections: DocSection[] };

/** The docs, the privacy policy and the terms: the key points first, then sections that open on a click. */
export function DocPage({ title, updated, intro, highlights, sections }: Props) {
  return (
    <>
      <Header />
      <main className={styles.page}>
        <h1 className="display">{title}</h1>
        {updated && <p className={styles.updated}>Last updated {updated}</p>}
        <p className={styles.intro}>{intro}</p>
        <ul className={styles.highlights} aria-label="Key points">
          {highlights.map(({ title, text }) => (
            <li key={title}>
              <b>{title}</b>
              {text}
            </li>
          ))}
        </ul>
        <div className={styles.sections}>
          {sections.map(({ id, title, body }) => (
            <details key={id}>
              <summary>
                <h2>{title}</h2>
              </summary>
              {/* The id is inside, so that a link to a section also opens it. */}
              <div id={id} className={styles.section}>
                {body}
              </div>
            </details>
          ))}
        </div>
      </main>
      <footer className={styles.footer}>
        <SocialLinks className={styles.social} />
        <MakerLogo dark />
        <LanguagePicker />
      </footer>
    </>
  );
}
