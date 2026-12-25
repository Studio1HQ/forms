import type { ComponentProps } from "react";
import styles from "./icon-button.module.css";
import { SilverIcon, type IconName } from "./silver";

type Props = Omit<ComponentProps<"button">, "children" | "className"> & { icon: IconName; name: string; side?: "left" };

/** An icon to press. Its name shows on hover and is read out. */
export function IconButton({ icon, name, side, ...rest }: Props) {
  return (
    <button type="button" className={styles.tool} aria-label={name} data-name={name} data-side={side} {...rest}>
      <SilverIcon name={icon} />
    </button>
  );
}
