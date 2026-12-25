import type { ReactNode } from "react";
import { artHue, type Design } from "@/lib/design";
import { Art } from "./art";
import styles from "./form.module.css";

type Props = { design: Design; page?: boolean; children: ReactNode };

/** What is behind a form. "page" keeps it still while the form scrolls. */
export function FormStage({ design: { theme, background }, page = false, children }: Props) {
  const art = artHue(background) !== undefined;
  const color = art ? undefined : background === "plain" ? (theme === "light" ? "#fff" : "#000") : background;
  return (
    <div data-plain={background === "plain" || undefined} className={`${styles.stage} ${page ? styles.page : ""}`}>
      <div className={styles.art} style={{ background: color }} aria-hidden="true">
        {art && <Art id={background} />}
      </div>
      {children}
    </div>
  );
}
