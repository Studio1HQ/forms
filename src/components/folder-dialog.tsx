"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

type Props = {
  title: string;
  /** What the button says. */
  action: string;
  initial?: string;
  /** The lists a new folder can go in, when there is more than one. */
  places?: { id: string; label: string }[];
  /** The one chosen to begin with. */
  place?: string;
  /** Does it, and returns a problem if there was one. */
  onSave: (name: string, place: string) => Promise<string | undefined>;
  onClose: () => void;
};

/** Asks for the name of a folder. Render it only while it should be open. */
export function FolderDialog({ title, action, initial = "", places = [], place = "", onSave, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(initial);
  const [where, setWhere] = useState(place);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => dialog.current?.showModal(), []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const problem = await onSave(name, where);
    setBusy(false);
    if (problem) return setError(problem);
    dialog.current?.close();
  }

  return (
    <dialog ref={dialog} data-theme="light" aria-labelledby="folder-title" onClose={onClose} className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-line p-6 text-sm backdrop:bg-black/60">
      <form onSubmit={submit}>
        <h2 id="folder-title" className="text-xl font-medium tracking-tight">
          {title}
        </h2>
        <label className="mt-4 block">
          <span className="mb-2 block font-medium">Name</span>
          <input className="control" autoFocus autoComplete="off" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        {places.length > 1 && (
          <label className="mt-4 block">
            <span className="mb-2 block font-medium">For the forms of</span>
            <select className="control" value={where} onChange={(e) => setWhere(e.target.value)}>
              {places.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
        {where !== "" && <p className="mt-3 text-dim">Everyone in the organization sees this folder.</p>}
        <p role="alert" className="mt-3 text-bad empty:hidden">
          {error}
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="pill" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button className="pill pill-solid" disabled={busy || !name.trim() || name.trim() === initial}>
            {action}
          </button>
        </div>
      </form>
    </dialog>
  );
}
