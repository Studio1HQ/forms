import styles from "./form.module.css";
import { Wordmark } from "./wordmark";

/** One Forms' name in plain lettering, on people's forms on the Free plan. */
export function MadeWith() {
  return (
    <a href="/" target="_blank" className={styles.badge} title="Made with One Forms">
      <Wordmark />
    </a>
  );
}
