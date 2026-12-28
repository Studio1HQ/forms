"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/client";
import { useSubmitType } from "@/lib/use-ready";
import { CopyButton } from "./copy-button";

export type Referral = { id: string; name: string; code: string; active: boolean; registrations: number; stars: number; opens: number };

type Props = { formId: string; slug: string; initial: Referral[]; direct: { registrations: number; stars: number }; /** The form checks for GitHub stars. */ starred: boolean };

export function ReferralManager({ formId, slug, initial, direct, starred }: Props) {
  const submitType = useSubmitType();
  const [referrals, setReferrals] = useState(initial);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const url = `/api/forms/${formId}/referrals`;

  const tally = (r: { registrations: number; stars: number }) => `${r.registrations} ${r.registrations === 1 ? "registration" : "registrations"}${starred || r.stars ? ` · ${r.stars} starred` : ""}`;

  async function create(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setFields({});
    const res = await api<Referral>(url, "POST", { name, code });
    setBusy(false);
    if (!res.ok) {
      setFields(res.fields);
      if (!Object.keys(res.fields).length) setError(res.error);
      return;
    }
    setReferrals([...referrals, res.data]);
    setName("");
    setCode("");
  }

  async function setActive(id: string, active: boolean) {
    setError("");
    const res = await api(`${url}/${id}`, "PATCH", { active });
    if (!res.ok) return setError(res.error);
    setReferrals((now) => now.map((r) => (r.id === id ? { ...r, active } : r)));
  }

  async function remove(id: string) {
    setError("");
    const res = await api(`${url}/${id}`, "DELETE");
    if (!res.ok) return setError(res.error);
    setReferrals((now) => now.filter((r) => r.id !== id));
  }

  return (
    <>
      <form onSubmit={create} noValidate className="grid items-start gap-4 sm:grid-cols-[1fr_1fr_auto]">
        <div>
          <label htmlFor="ref-name" className="mb-2 block text-sm font-medium">
            Person or community
          </label>
          <input
            id="ref-name"
            className="control"
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={Boolean(fields.name)}
            aria-describedby="ref-name-info"
          />
          <p id="ref-name-info" className="mt-2 text-sm text-bad empty:hidden">
            {fields.name}
          </p>
        </div>
        <div>
          <label htmlFor="ref-code" className="mb-2 block text-sm font-medium">
            Code
          </label>
          <input
            id="ref-code"
            className="control"
            maxLength={24}
            placeholder="Leave empty to generate one"
            autoComplete="off"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            aria-invalid={Boolean(fields.code)}
            aria-describedby="ref-code-info"
          />
          <p id="ref-code-info" className="mt-2 text-sm text-bad empty:hidden">
            {fields.code}
          </p>
        </div>
        <button type={submitType} className="pill pill-solid min-h-10 justify-self-start sm:mt-[1.8125rem]" disabled={busy}>
          Create code
        </button>
      </form>
      <p role="alert" className="mt-3 text-sm text-bad empty:hidden">
        {error}
      </p>

      <ul className="mt-10 border-t border-hair">
        {referrals.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-hair py-4">
            <div className="min-w-0 flex-1 basis-48">
              <p className="truncate font-medium">{r.name}</p>
              <p className="text-sm text-dim">
                {r.code}
                {!r.active && " (paused)"} · Link opened {r.opens} {r.opens === 1 ? "time" : "times"}
              </p>
            </div>
            <Link href={`/forms/${formId}/responses?from=${r.id}`} className="text-link py-2 text-sm tabular-nums">
              {tally(r)}
            </Link>
            <div className="flex flex-wrap gap-2">
              <CopyButton path={`/f/${slug}?ref=${r.code}`} label="Copy link" />
              <CopyButton text={r.code} label="Copy code" />
              <button type="button" className="pill" onClick={() => setActive(r.id, !r.active)}>
                {r.active ? "Pause" : "Resume"}
              </button>
              {r.registrations === 0 && (
                <button type="button" className="pill text-bad" onClick={() => remove(r.id)}>
                  Delete
                </button>
              )}
            </div>
          </li>
        ))}
        <li className="flex flex-wrap items-center justify-between gap-4 border-b border-hair py-4">
          <p>No code</p>
          <Link href={`/forms/${formId}/responses?from=direct`} className="text-link py-2 text-sm tabular-nums">
            {tally(direct)}
          </Link>
        </li>
      </ul>
    </>
  );
}
