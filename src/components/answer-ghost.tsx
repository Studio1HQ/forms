import { FIELD_LABELS, hasOptions, isGrid, PROFILE_SITES, reposOf, scaleOf, siteOf, starTargets, type Field } from "@/lib/form";
import styles from "./editor.module.css";
import { SilverIcon } from "./silver";

const SHOWN = 8;

/** How a question is answered, drawn on its closed card. */
export function AnswerGhost({ field }: { field: Field }) {
  const { type } = field;
  const options = [...field.options, hasOptions(type) && field.other ? `${field.other} (with a text box)` : ""].filter(Boolean);
  if (type === "section" || type === "text") return null;
  if (type === "image") {
    return field.media ? (
      // eslint-disable-next-line @next/next/no-img-element -- already resized when it was uploaded
      <img src={`/api/banners/${field.media}`} alt="" className={`${styles.media} mt-3`} />
    ) : (
      <span className={`${styles.empty} mt-3`}>
        <SilverIcon name="image" size={32} />
      </span>
    );
  }
  if (type === "video") {
    return (
      <span className={`${styles.empty} mt-3 gap-2 px-4 py-6 text-sm`}>
        <SilverIcon name="video" size={32} />
        {field.media}
      </span>
    );
  }
  if (type === "radio" || type === "checkboxes" || type === "select") {
    const mark = type === "checkboxes" ? "checkbox" : "radio";
    return (
      <span className={styles.ghost}>
        {options.slice(0, SHOWN).map((option, i) => (
          <span key={i} className={styles.choice}>
            {type === "select" ? <span className="w-4 flex-none tabular-nums">{i + 1}.</span> : <SilverIcon name={mark} size={16} />}
            {option}
          </span>
        ))}
        {options.length > SHOWN && <span className="mt-2 block">and {options.length - SHOWN} more</span>}
      </span>
    );
  }
  if (type === "rating") {
    return (
      <span className={`${styles.ghost} ${styles.numbers}`}>
        {scaleOf(field).values.map((n) => (
          <SilverIcon key={n} name="star" />
        ))}
      </span>
    );
  }
  if (type === "scale") {
    return (
      <span className={`${styles.ghost} ${styles.scale}`}>
        <span>{field.minLabel}</span>
        <span className={styles.numbers}>
          {scaleOf(field).values.map((n) => (
            <span key={n}>{n}</span>
          ))}
        </span>
        <span>{field.maxLabel}</span>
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
  if (type === "github_star" && starTargets(field).some((target) => target.picture)) {
    return (
      <span className={`${styles.ghost} space-y-3`}>
        {starTargets(field).map(({ repo, picture }) => (
          <span key={repo} className="block">
            {/* eslint-disable-next-line @next/next/no-img-element -- already resized when it was uploaded */}
            {picture && <img src={`/api/banners/${picture}`} alt="" className={`${styles.media} mb-2`} />}
            {repo}
          </span>
        ))}
      </span>
    );
  }
  return (
    <span className={styles.ghost}>
      <span className={styles.line} data-long={type === "long_text" || undefined}>
        {type === "github_star" ? reposOf(field).join(", ") || "No repository chosen" : type === "profile" ? `${PROFILE_SITES[siteOf(field)].prefix}username` : `${FIELD_LABELS[type]}${type === "short_text" || type === "long_text" ? " text" : ""}`}
      </span>
    </span>
  );
}
