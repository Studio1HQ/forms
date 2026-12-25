"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Props = {
  title: string;
  text: string;
  /** What the button that goes ahead says. */
  action: string;
  /** Does it, and returns a problem if there was one. */
  onConfirm: () => Promise<string | undefined>;
  onClose: () => void;
  /** Afterwards. Without it, the page shows its new state. */
  onDone?: () => void;
};

/** Asks before something that can't simply be undone. Render it only while it should be open. */
export function ConfirmDialog({ title, text, action, onConfirm, onClose, onDone }: Props) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => dialog.current?.showModal(), []);

  async function confirm() {
    setBusy(true);
    setError("");
    const problem = await onConfirm();
    setBusy(false);
    if (problem) return setError(problem);
    dialog.current?.close();
    if (onDone) onDone();
    else router.refresh();
  }

  return (
    <dialog
      ref={dialog}
      data-theme="light"
      aria-labelledby="confirm-title"
      onClose={onClose}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-line p-6 text-sm backdrop:bg-black/60"
    >
      <h2 id="confirm-title" className="text-xl font-medium tracking-tight break-words">
        {title}
      </h2>
      <p className="mt-3 break-words">{text}</p>
      <p role="alert" className="mt-3 text-bad empty:hidden">
        {error}
      </p>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="pill" onClick={() => dialog.current?.close()}>
          Cancel
        </button>
        <button type="button" className="pill pill-danger" disabled={busy} onClick={confirm}>
          {action}
        </button>
      </div>
    </dialog>
  );
}
