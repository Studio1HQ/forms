import type { ReactNode } from "react";
import { Phosphor, type PhosphorName } from "./phosphor";

/** A line of a menu, which closes it. */
export function MenuItem({ icon, label, danger, onPick }: { icon: PhosphorName | Exclude<ReactNode, string>; label: string; danger?: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      data-danger={danger}
      onClick={(e) => {
        e.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
        onPick();
      }}
    >
      {typeof icon === "string" ? <Phosphor name={icon as PhosphorName} /> : icon} {label}
    </button>
  );
}
