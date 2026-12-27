"use client";

import { useState, type FormEvent } from "react";
import { api } from "@/lib/client";
import { useSubmitType } from "@/lib/use-ready";
import { AuthCard } from "./auth-card";
import styles from "./glow.module.css";

const WORDS = {
  invites: {
    title: "Stop invites?",
    about: "People using One Forms won't be able to invite you to their forms by email. You can still open and answer any form.",
    button: "Stop invites",
    done: "Invites stopped",
    after: "Nobody can invite this address to a form on One Forms any more.",
  },
  messages: {
    title: "Stop messages?",
    about: "The person who made this form won't be able to send you messages, about this form or any other of theirs. You can still answer their forms.",
    button: "Stop messages",
    done: "Messages stopped",
    after: "The person who made this form can't send messages to this address any more.",
  },
};

/** Asks before it stops anything, so that a link opened by an email scanner changes nothing. */
export function StopEmails({ token, kind }: { token: string; kind: keyof typeof WORDS }) {
  const submitType = useSubmitType();
  const words = WORDS[kind];
  const [state, setState] = useState<{ busy?: true; done?: true; error?: string }>({});

  async function stop(event: FormEvent) {
    event.preventDefault();
    setState({ busy: true });
    const res = await api(`/api/stop-${kind}/${token}`, "POST");
    setState(res.ok ? { done: true } : { error: res.error });
  }

  return (
    <AuthCard title={state.done ? words.done : words.title}>
      <p role="status" className={styles.cardNote}>{state.done ? words.after : words.about}</p>
      {!state.done && (
        <form method="post" onSubmit={stop} className="mt-5">
          <p role="alert">{state.error}</p>
          <button type={submitType} disabled={state.busy}>
            {words.button}
          </button>
        </form>
      )}
    </AuthCard>
  );
}
