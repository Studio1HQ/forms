import type { ReactNode } from "react";
import { DEFAULT_DESIGN, type Design } from "@/lib/design";
import { Banner } from "./art";
import styles from "./form.module.css";
import { Wordmark } from "./wordmark";

/** The glass a form sits on, black or white, with the maker's name at the bottom. */
export function FormSheet({ design = DEFAULT_DESIGN, embed = false, children }: { design?: Design; embed?: boolean; children: ReactNode }) {
  return (
    <div data-theme={design.theme} className={`${styles.sheet} ${embed ? styles.embed : ""}`}>
      <Banner id={design.banner} />
      {children}
      <div className={styles.powered}>
        <a href="/" target="_blank">
          Powered by <Wordmark />
        </a>
      </div>
    </div>
  );
}
