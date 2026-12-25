"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";

type Props = { form: { id: string; title: string }; onClose: () => void; onDeleted: () => void };

/** Asks before deleting a form. Render it only while it should be open. */
export function DeleteDialog({ form, onClose, onDeleted }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => dialog.current?.showModal(), []);

  async function remove() {
    setBusy(true);
    setError("");
    const res = await api(`/api/forms/${form.id}`, "DELETE");
    if (res.ok) return onDeleted();
    setBusy(false);
    setError(res.error);
  }

  return (
    <dialog
      ref={dialog}
      data-theme="light"
      aria-labelledby="delete-title"
      onClose={onClose}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-line p-6 text-sm backdrop:bg-black/60"
    >
      <h2 id="delete-title" className="text-xl font-medium tracking-tight">
        Delete this form?
      </h2>
      <p className="mt-3 break-words">
        “{form.title}”, its responses and its referral codes will be deleted. You can&apos;t undo this.
      </p>
      <p role="alert" className="mt-3 text-bad empty:hidden">
        {error}
      </p>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="pill" onClick={() => dialog.current?.close()}>
          Keep form
        </button>
        <button type="button" className="pill pill-danger" disabled={busy} onClick={remove}>
          Delete form
        </button>
      </div>
    </dialog>
  );
}
