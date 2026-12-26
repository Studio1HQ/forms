"use client";

import { useState, type FormEvent } from "react";
import { api } from "@/lib/client";
import { useSubmitType } from "@/lib/use-ready";
import { AuthCard } from "./auth-card";
import styles from "./glow.module.css";

/** Asks before it stops anything, so that a link opened by an email scanner changes nothing. */
export function StopInvites({ token }: { token: string }) {
  const submitType = useSubmitType();
  const [state, setState] = useState<{ busy?: true; done?: true; error?: string }>({});

  async function stop(event: FormEvent) {
    event.preventDefault();
    setState({ busy: true });
    const res = await api(`/api/stop-invites/${token}`, "POST");
    setState(res.ok ? { done: true } : { error: res.error });
  }

  return (
    <AuthCard title={state.done ? "Invites stopped" : "Stop invites?"}>
      <p role="status" className={styles.cardNote}>{state.done ? "Nobody can invite this address to a form on One Forms any more." : "People using One Forms won't be able to invite you to their forms by email. You can still open and answer any form."}</p>
      {!state.done && (
        <form method="post" onSubmit={stop} className="mt-5">
          <p role="alert">{state.error}</p>
          <button type={submitType} disabled={state.busy}>
            Stop invites
          </button>
        </form>
      )}
    </AuthCard>
  );
}
