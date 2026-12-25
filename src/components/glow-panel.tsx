import type { ReactNode } from "react";
import styles from "./glow.module.css";

/** The rounded panel with the grainy glow. */
export function GlowPanel({ children }: { children: ReactNode }) {
  return (
    <div className={styles.panel}>
      <div className={styles.glow} aria-hidden="true" />
      <div className={styles.grain} aria-hidden="true" />
      {children}
    </div>
  );
}
