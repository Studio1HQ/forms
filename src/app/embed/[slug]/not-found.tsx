import { EmbedBridge } from "@/components/embed-bridge";
import { FormSheet } from "@/components/form-sheet";
import styles from "@/components/form.module.css";

export default function NotFound() {
  return (
    <EmbedBridge>
      <FormSheet embed>
        <div className={styles.done}>
          <h1 className={styles.title}>This form isn&apos;t available</h1>
          <p>It may not be published yet, or it was deleted.</p>
        </div>
      </FormSheet>
    </EmbedBridge>
  );
}
