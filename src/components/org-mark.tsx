import type { CSSProperties } from "react";
import styles from "./org-mark.module.css";

const TONES = ["#1c6fdc", "#0b7285", "#087f5b", "#c2410c", "#475569", "#946200"];

/** A colour that stays the same for the same id or email. */
export const toneOf = (text: string) => TONES[[...text].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % TONES.length];

export const firstLetter = (name: string) => ([...name.trim()][0] ?? "").toUpperCase();

export type Org = { id: string; name: string; icon: string | null };

/** An organization's icon, or the first letter of its name until it has one. "picture" is a new icon that is still on its way. */
export function OrgMark({ org, picture, size = 20 }: { org: Org; picture?: string; size?: number }) {
  const src = picture || (org.icon && `/api/org-icons/${org.icon}`);
  const style = { "--size": `${size / 16}rem`, "--tone": toneOf(org.id) } as CSSProperties;
  // eslint-disable-next-line @next/next/no-img-element -- small already, and stored here
  return src ? <img src={src} alt="" className={styles.mark} style={style} /> : <span className={styles.mark} style={style} data-letter={firstLetter(org.name)} />;
}
