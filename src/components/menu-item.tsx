import { Phosphor, type PhosphorName } from "./phosphor";

/** A line of a menu, which closes it. */
export function MenuItem({ icon, label, danger, onPick }: { icon: PhosphorName; label: string; danger?: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      data-danger={danger}
      onClick={(e) => {
        e.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
        onPick();
      }}
    >
      <Phosphor name={icon} /> {label}
    </button>
  );
}
