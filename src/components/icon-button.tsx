import type { ComponentProps, CSSProperties } from "react";
import styles from "./icon-button.module.css";
import { SilverIcon, type IconName } from "./silver";

type Props = Omit<ComponentProps<"button">, "children" | "className"> & { icon: IconName; name: string; tone?: string; side?: "left" | "end" };

/** Gives a tool a colour: a pale tint of it shows behind the icon on hover. */
export const toned = (tone: string) => ({ "data-toned": true, style: { "--tone": tone } as CSSProperties });

/** An icon to press. Its name shows on hover and is read out. */
export function IconButton({ icon, name, tone, side, ...rest }: Props) {
  return (
    <button type="button" className={styles.tool} aria-label={name} data-name={name} data-side={side} {...(tone ? toned(tone) : {})} {...rest}>
      <SilverIcon name={icon} tone={tone} />
    </button>
  );
}
