import type { ReactNode } from "react";
import styles from "./not-found.module.css";

/** Drawn like the ONE wordmark: wide, with flat ends and an arched diagonal. */
function Four() {
  return (
    <svg viewBox="0 0 115 110" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M70 0H94V67H115V83H94V110H73V83H0V67C33 55 57 31 70 0ZM73 67V27C62 45 49 58 33 67Z" />
    </svg>
  );
}

/** 404 as large as the space allows, with the message inside the zero. Never scrolls. */
export function NotFoundArt({ silver = false, children }: { silver?: boolean; children: ReactNode }) {
  return (
    <div className={styles.space} data-silver={silver || undefined}>
      <div className={styles.digits}>
        <Four />
        <div className={styles.zero}>
          <svg viewBox="0 0 190 110" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M95 0C149 0 190 21 190 55S149 110 95 110 0 89 0 55 41 0 95 0ZM95 16C52 16 22 31 22 55S52 94 95 94 168 79 168 55 138 16 95 16Z" />
          </svg>
          <div className={styles.message}>{children}</div>
        </div>
        <Four />
      </div>
    </div>
  );
}
