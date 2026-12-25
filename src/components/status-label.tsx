const LABELS = { draft: "Draft", live: "Live", closed: "Closed" };

export type FormStatus = keyof typeof LABELS;

export function StatusLabel({ status }: { status: FormStatus }) {
  return <span className={`text-sm ${status === "live" ? "text-good" : "text-dim"}`}>{LABELS[status]}</span>;
}
