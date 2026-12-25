"use client";

import { useState } from "react";
import { authClient, settle } from "@/lib/auth-client";

/** For someone who signed up with a password and hasn't opened the link in their email. */
export function ConfirmEmail({ email }: { email: string }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function send() {
    setBusy(true);
    const res = await settle(authClient.sendVerificationEmail({ email }));
    setBusy(false);
    setNote(res.ok ? "Sent. Open the link in the email." : res.error);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <p role="status" className="text-sm text-dim empty:hidden">
        {note}
      </p>
      <button type="button" className="pill" disabled={busy} onClick={send}>
        Email me a link to confirm
      </button>
    </div>
  );
}
