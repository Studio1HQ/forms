import type { ReactNode } from "react";
import type { Design } from "@/lib/design";
import styles from "./form.module.css";
import { MadeWith } from "./made-with";

type Props = { design: Design; page?: boolean; /** Whether One Forms' name shows at the bottom. */ branded?: boolean; children: ReactNode };

/** The page behind a form: plain black or plain white. */
export function FormStage({ design: { theme }, page = false, branded = false, children }: Props) {
  return (
    <div data-page={theme} className={`${styles.stage} ${page ? styles.page : ""}`}>
      {children}
      {branded && <MadeWith />}
    </div>
  );
}
