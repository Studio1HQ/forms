"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/client";
import { REQUEST_KINDS } from "@/lib/requests";
import { useSubmitType } from "@/lib/use-ready";
import styles from "./dashboard.module.css";

/** "left" is how many setup requests remain this month, out of "included". "initialKind" is chosen already. */
export function SetupRequest({ left, included, startsOn, initialKind = "" }: { left: number; included: number; startsOn: string; initialKind?: string }) {
  const router = useRouter();
  const submitType = useSubmitType();
  const [kind, setKind] = useState(initialKind);
  const [details, setDetails] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setSent(false);
    setError("");
    const res = await api("/api/requests", "POST", { kind, details });
    setBusy(false);
    setFields(res.ok ? {} : res.fields);
    if (!res.ok) return setError(Object.keys(res.fields).length ? "" : res.error);
    setSent(true);
    setKind("");
    setDetails("");
    router.refresh();
  }

  const option = ({ id, label }: { id: string; label: string }) => (
    <option key={id} value={id}>
      {label}
    </option>
  );
  return (
    <form onSubmit={submit} noValidate className={`${styles.panel} ${styles.fields}`}>
      <label>
        <span>What do you need?</span>
        <select className="control" value={kind} aria-invalid={Boolean(fields.kind)} aria-describedby="kind-problem" onChange={(e) => setKind(e.target.value)}>
          <option value="">Select an option</option>
          <optgroup label="Set up for you">
            {REQUEST_KINDS.filter((k) => k.setup).map((k) => (
              <option key={k.id} value={k.id} disabled={left < 1}>
                {k.label}
              </option>
            ))}
          </optgroup>
          <optgroup label="Anything else">{REQUEST_KINDS.filter((k) => !k.setup).map(option)}</optgroup>
        </select>
        <span id="kind-problem" className="text-bad empty:hidden">
          {fields.kind}
        </span>
      </label>
      <label>
        <span>Details</span>
        <textarea
          className="control"
          rows={5}
          maxLength={4000}
          placeholder="What is it for, and when do you need it?"
          value={details}
          aria-invalid={Boolean(fields.details)}
          aria-describedby="details-problem"
          onChange={(e) => setDetails(e.target.value)}
        />
        <span id="details-problem" className="text-bad empty:hidden">
          {fields.details}
        </span>
      </label>
      <p role="alert">{error}</p>
      <div className={styles.sendRow}>
        <button type={submitType} className="pill pill-solid" disabled={busy}>
          {busy ? "Sending…" : "Send request"}
        </button>
        <p role="status">
          {sent ? (
            "Sent. Our reply will appear below."
          ) : included ? (
            `${left} of ${included} setup ${included === 1 ? "request" : "requests"} left this month`
          ) : (
            <>
              Setup starts on the {startsOn} plan. <Link href="/settings/plans">See plans</Link>
            </>
          )}
        </p>
      </div>
    </form>
  );
}
