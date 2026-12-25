import type { ReactNode } from "react";
import { DEFAULT_DESIGN, type Design } from "@/lib/design";
import { Banner } from "./art";
import styles from "./form.module.css";
import { MadeWith } from "./made-with";

/** The surface a form sits on, black or white. Inside other sites there is no page around it, so One Forms' name goes here. */
export function FormSheet({ design = DEFAULT_DESIGN, embed = false, branded = true, children }: { design?: Design; embed?: boolean; branded?: boolean; children: ReactNode }) {
  return (
    <div data-theme={design.theme} className={`${styles.sheet} ${embed ? styles.embed : ""}`}>
      <Banner id={design.banner} />
      {children}
      {embed && branded && <MadeWith />}
    </div>
  );
}
