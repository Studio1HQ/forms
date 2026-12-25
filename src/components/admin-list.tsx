"use client";

import { useState, type FormEvent } from "react";
import { api } from "@/lib/client";
import { useSubmitType } from "@/lib/use-ready";
import { CopyButton } from "./copy-button";

type Admin = { id: string; name: string; email: string };
type Props = { formId: string; origin: string; initialToken: string; initial: Admin[] };

/** Who else can see this form's responses, and the link that adds them. */
export function AdminList({ formId, origin, initialToken, initial }: Props) {
  const submitType = useSubmitType();
  const [token, setToken] = useState(initialToken);
  const [admins, setAdmins] = useState(initial);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const link = `${origin}/join/${token}`;

  async function send<T>(method: string, body?: unknown) {
    setBusy(true);
    setError("");
    setNote("");
    const res = await api<T>(`/api/forms/${formId}/admins`, method, body);
    setBusy(false);
    if (!res.ok) setError(res.error);
    return res.ok ? res.data : null;
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    const data = await send<{ admins: Admin[] }>("POST", { email });
    if (!data) return;
    setAdmins(data.admins);
    setEmail("");
  }

  async function remove(admin: Admin) {
    const data = await send<{ token: string }>("DELETE", { userId: admin.id });
    if (!data) return;
    setAdmins((now) => now.filter((a) => a.id !== admin.id));
    setToken(data.token);
    setNote(`${admin.name} was removed. The viewer link is new, so the old one no longer works.`);
  }

  async function renew() {
    const data = await send<{ token: string }>("PUT");
    if (!data) return;
    setToken(data.token);
    setNote("The old viewer link no longer works.");
  }

  return (
    <section>
      <h2 className="text-lg font-medium">Link for viewers</h2>
      <p className="mt-1 text-sm text-dim">Viewers can see and export responses. They can&apos;t change the form.</p>
      <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border border-line p-3 pl-4">
        <p className="min-w-0 flex-1 basis-48 truncate text-sm" title={link}>
          {link.replace(/^https?:\/\//, "")}
        </p>
        <button type="button" className="pill" disabled={busy} onClick={renew}>
          New link
        </button>
        <CopyButton text={link} label="Copy viewer link" />
      </div>
      <form onSubmit={add} noValidate className="mt-4 flex flex-wrap gap-2">
        <input
          className="control min-w-0 flex-1 basis-56"
          type="email"
          aria-label="Viewer's email"
          placeholder="Add someone by email"
          autoComplete="off"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby="admin-problem"
        />
        <button type={submitType} className="pill pill-solid min-h-10" disabled={busy || !email.trim()}>
          Add viewer
        </button>
      </form>
      <p id="admin-problem" role="alert" className="mt-2 text-sm text-bad empty:hidden">
        {error}
      </p>
      <p role="status" className="mt-2 text-sm text-dim empty:hidden">
        {note}
      </p>
      {admins.length > 0 && (
        <ul className="mt-4 border-t border-hair text-sm">
          {admins.map((admin) => (
            <li key={admin.id} className="flex items-center justify-between gap-4 border-b border-hair py-3">
              <p className="min-w-0 [overflow-wrap:anywhere]">
                <span className="font-medium">{admin.name}</span> <span className="text-dim">{admin.email}</span>
              </p>
              <button type="button" className="pill" aria-label={`Remove ${admin.name}`} disabled={busy} onClick={() => remove(admin)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
