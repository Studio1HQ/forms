"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/client";
import { opened, rate, registered } from "@/lib/referrers";
import { useSubmitType } from "@/lib/use-ready";
import { CopyButton } from "./copy-button";
import editor from "./editor.module.css";

export type Referral = { id: string; name: string; code: string; active: boolean; registrations: number; stars: number; opens: number };

type Props = { formId: string; slug: string; initial: Referral[]; direct: { registrations: number; stars: number }; /** The form checks for GitHub stars. */ starred: boolean; /** The form has a "Referral code" question. */ question: boolean };

export function ReferralManager({ formId, slug, initial, direct, starred, question }: Props) {
  const submitType = useSubmitType();
  const [referrals, setReferrals] = useState(initial);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [typing, setTyping] = useState(question);
  const [typingSaid, setTypingSaid] = useState("");
  const url = `/api/forms/${formId}/referrals`;

  const tally = (r: { registrations: number; stars: number }) => `${registered(r.registrations)}${r.registrations && (starred || r.stars) ? ` · ${r.stars || "none"} starred` : ""}`;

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

  /** Puts the question where people type a code on the form, or takes it out. */
  async function setQuestion(on: boolean) {
    setTyping(on);
    setTypingSaid("");
    const res = await api<{ question: boolean }>(url, "PATCH", { question: on });
    if (!res.ok) {
      setTyping(!on);
      return setTypingSaid(res.error);
    }
    setTyping(res.data.question);
    setTypingSaid(res.data.question ? "Added to the form." : "Removed from the form. Codes people already typed still count.");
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

      <div className="mt-8 rounded-2xl border border-line p-4">
        <label className="flex items-start justify-between gap-4">
          <span>
            <span className="font-medium">Let people type a code</span>
            <span className="mt-1 block text-sm text-dim">
              Adds a &ldquo;Referral code&rdquo; question to the form, for people who heard about it without the link. A code they type wins over the link. To move or reword it, open{" "}
              <Link href={`/forms/${formId}`} className="text-link">
                Questions
              </Link>
              .
            </span>
          </span>
          <input type="checkbox" role="switch" className={`${editor.switch} mt-1 shrink-0`} checked={typing} onChange={(e) => setQuestion(e.target.checked)} />
        </label>
        <p role="status" className="mt-2 text-sm text-dim empty:hidden">
          {typingSaid}
        </p>
      </div>

      <ul className="mt-8 border-t border-hair">
        {referrals.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-hair py-4">
            <div className="min-w-0 flex-1 basis-48">
              <p className="truncate font-medium">{r.name}</p>
              <p className="text-sm text-dim">
                <span className="whitespace-nowrap">
                  {r.code}
                  {!r.active && " (paused)"} ·
                </span>{" "}
                <span className="whitespace-nowrap">{opened(r.opens)}</span>
                {/* Typed codes can bring more registrations than opens. A rate says nothing then. */}
                {r.registrations > 0 && r.registrations <= r.opens && <span className="whitespace-nowrap"> · {rate(r.registrations, r.opens)} registered</span>}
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
