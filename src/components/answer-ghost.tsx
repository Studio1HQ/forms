import { Circle, Image as Picture, Square, SquarePlay, Star } from "lucide-react";
import { FIELD_LABELS, isGrid, scaleOf, type Field } from "@/lib/form";
import styles from "./editor.module.css";
import { SilverIcon } from "./silver";

const SHOWN = 8;

/** How a question is answered, drawn on its closed card. */
export function AnswerGhost({ field }: { field: Field }) {
  const { type } = field;
  const options = field.options.filter(Boolean);
  if (type === "section" || type === "text") return null;
  if (type === "image") {
    return field.media ? (
      // eslint-disable-next-line @next/next/no-img-element -- already resized when it was uploaded
      <img src={`/api/banners/${field.media}`} alt="" className={`${styles.media} mt-3`} />
    ) : (
      <span className={`${styles.empty} mt-3`}>
        <SilverIcon Icon={Picture} size={22} />
      </span>
    );
  }
  if (type === "video") {
    return (
      <span className={`${styles.empty} mt-3 gap-2 px-4 py-6 text-sm`}>
        <SilverIcon Icon={SquarePlay} size={22} />
        {field.media}
      </span>
    );
  }
  if (type === "radio" || type === "checkboxes" || type === "select") {
    const Mark = type === "checkboxes" ? Square : Circle;
    return (
      <span className={styles.ghost}>
        {options.slice(0, SHOWN).map((option, i) => (
          <span key={i} className={styles.choice}>
            {type === "select" ? <span className="tabular-nums">{i + 1}.</span> : <SilverIcon Icon={Mark} size={16} />}
            {option}
          </span>
        ))}
        {options.length > SHOWN && <span className="mt-2 block">and {options.length - SHOWN} more</span>}
      </span>
    );
  }
  if (type === "scale" || type === "rating") {
    return (
      <span className={`${styles.ghost} ${styles.numbers}`}>
        {type === "scale" && field.minLabel}
        {scaleOf(field).values.map((n) => (type === "rating" ? <SilverIcon key={n} Icon={Star} /> : <span key={n}>{n}</span>))}
        {type === "scale" && field.maxLabel}
      </span>
    );
  }
  if (isGrid(type)) {
    return (
      <span className={styles.ghost}>
        <span className="block">Rows: {(field.rows ?? []).filter(Boolean).join(", ")}</span>
        <span className="mt-1 block">Columns: {options.join(", ")}</span>
      </span>
    );
  }
  if (type === "consent") return null;
  return (
    <span className={styles.ghost}>
      <span className={styles.line} data-long={type === "long_text" || undefined}>
        {type === "github_star" ? field.repo || "No repository chosen" : `${FIELD_LABELS[type]}${type === "short_text" || type === "long_text" ? " text" : ""}`}
      </span>
    </span>
  );
}
