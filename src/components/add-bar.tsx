import { useEffect, useRef, type ReactNode } from "react";
import styles from "./editor.module.css";

/** The add bar next to the open card. It scrolls into view if the card sits at the edge of the screen. */
export function AddBar({ children }: { children: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null);
  // In braces because Chrome returns a promise here, which React would take for a cleanup function.
  useEffect(() => {
    bar.current?.scrollIntoView({ block: "nearest" });
  }, []);
  return (
    <div className={styles.beside}>
      <div ref={bar} role="toolbar" aria-label="Add below" data-keep className={styles.adders}>
        {children}
      </div>
    </div>
  );
}
