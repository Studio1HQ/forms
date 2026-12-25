import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import styles from "./icon-button.module.css";
import { SilverIcon } from "./silver";

type Props = Omit<ComponentProps<"button">, "children" | "className"> & { Icon: LucideIcon; name: string; side?: "left" };

/** An icon to press. Its name shows on hover and is read out. */
export function IconButton({ Icon, name, side, ...rest }: Props) {
  return (
    <button type="button" className={styles.tool} aria-label={name} data-name={name} data-side={side} {...rest}>
      <SilverIcon Icon={Icon} />
    </button>
  );
}
