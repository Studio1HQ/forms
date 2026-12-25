"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { authClient, settle } from "@/lib/auth-client";
import { useSubmitType } from "@/lib/use-ready";
import { AuthCard } from "./auth-card";
import styles from "./glow.module.css";

/** Sends a form with one box, and shows "done" once it worked. */
function OneBox({ label, type, autoComplete, hint = "", action, send, done }: { label: string; type: string; autoComplete: string; hint?: string; action: string; send: (value: string) => ReturnType<typeof settle>; done: string }) {
  const submitType = useSubmitType();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("value") ?? "");
    setBusy(true);
    setError("");
    const res = await send(value);
    setBusy(false);
    if (res.ok) setSent(true);
    else setError(Object.values(res.fields)[0] ?? res.error);
  }

  if (sent) {
    return (
      <p role="status" className={styles.cardNote}>
        {done}
      </p>
    );
  }
  return (
    <form method="post" onSubmit={submit} noValidate className="mt-5">
      <div>
        <label htmlFor="value">
          {label}
          <span id="value-info">{hint}</span>
        </label>
        <input id="value" name="value" type={type} autoComplete={autoComplete} aria-invalid={Boolean(error)} aria-describedby="value-info value-problem" />
      </div>
      <p id="value-problem" role="alert">
        {error}
      </p>
      <button type={submitType} disabled={busy}>
        {busy ? "One moment…" : action}
      </button>
    </form>
  );
}

const Back = ({ href, children }: { href: string; children: string }) => (
  <p className={styles.cardNote}>
    <Link href={href} className="underline underline-offset-4">
      {children}
    </Link>
  </p>
);

export function ForgotPassword() {
  return (
    <AuthCard title="Reset your password">
      <OneBox
        label="Email"
        type="email"
        autoComplete="email"
        action="Email me a link"
        send={(email) => settle(authClient.requestPasswordReset({ email }))}
        done="If this email has an account, a link to choose a new password is on its way. It works for an hour. Check your spam folder too."
      />
      <Back href="/login">Back to log in</Back>
    </AuthCard>
  );
}

export function ResetPassword({ token }: { token: string }) {
  return (
    <AuthCard title="Choose a new password">
      <OneBox
        label="New password"
        type="password"
        autoComplete="new-password"
        hint="At least 10 characters"
        action="Save password"
        send={(newPassword) => settle(authClient.resetPassword({ newPassword, token }))}
        done="Your password was changed, and you're logged out everywhere. Log in with the new one."
      />
      <Back href="/login">Log in</Back>
      <Back href="/forgot-password">Get a new link</Back>
    </AuthCard>
  );
}
