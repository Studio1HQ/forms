"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/client";
import { useSubmitType } from "@/lib/use-ready";
import styles from "./dashboard.module.css";

export function NameForm({ initial }: { initial: string }) {
  const router = useRouter();
  const [name, setName] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const res = await api("/api/account", "PATCH", { name });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setSaved(name);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className={styles.fields}>
      <label>
        <span>Name</span>
        <input className="control" autoComplete="name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <p role="alert">{error}</p>
      <button className="pill pill-solid" disabled={busy || !name.trim() || name === saved}>
        Save name
      </button>
    </form>
  );
}

const PASSWORDS = [
  { name: "current", label: "Current password", autoComplete: "current-password" },
  { name: "next", label: "New password", autoComplete: "new-password" },
];

export function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const router = useRouter();
  const submitType = useSubmitType();
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setDone(false);
    setError("");
    setFields({});
    const res = await api("/api/account/password", "POST", Object.fromEntries(new FormData(form)));
    setBusy(false);
    if (!res.ok) {
      setFields(res.fields);
      return setError(Object.keys(res.fields).length ? "" : res.error);
    }
    form.reset();
    setDone(true);
    router.refresh();
  }

  return (
    <form method="post" onSubmit={submit} noValidate className={styles.fields}>
      {PASSWORDS.filter(({ name }) => hasPassword || name === "next").map(({ label, ...input }) => (
        <label key={input.name}>
          <span>{label}</span>
          <input {...input} type="password" className="control" aria-invalid={Boolean(fields[input.name])} aria-describedby={`${input.name}-problem`} />
          <span id={`${input.name}-problem`} className="text-bad empty:hidden">
            {fields[input.name]}
          </span>
        </label>
      ))}
      <p role="alert">{error}</p>
      <p role="status">{done && "Password changed. Your other devices are logged out."}</p>
      <button type={submitType} className="pill pill-solid" disabled={busy}>
        {hasPassword ? "Change password" : "Set password"}
      </button>
    </form>
  );
}
