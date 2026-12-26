"use client";

import { useState, type FormEvent } from "react";
import { api } from "@/lib/client";
import type { Invites } from "@/lib/form-invites";
import { addressesIn, MOST_INVITES } from "@/lib/invites";
import { useSubmitType } from "@/lib/use-ready";
import { PagedList } from "./paged-list";

const day = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

/** Emails people a link to the form. */
export function InvitePeople({ formId, live, initial }: { formId: string; live: boolean; initial: Invites }) {
  const submitType = useSubmitType();
  const [invites, setInvites] = useState(initial);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  const { emails, bad } = addressesIn(text);
  const before = new Set(invites.people.map((person) => person.email));
  const fresh = emails.filter((email) => !before.has(email));
  const over = fresh.length - invites.left;
  const until = invites.until && day.format(new Date(invites.until));
  const limit = !until
    ? `You can invite ${MOST_INVITES} people a week.`
    : invites.left
      ? `You can invite ${invites.left} more ${invites.left === 1 ? "person" : "people"} until ${until}.`
      : `You can invite more people after ${until}.`;
  const wrong =
    bad.length > 0
      ? `Check ${bad.length === 1 ? "this address" : "these addresses"}: ${bad.slice(0, 5).join(", ")}${bad.length > 5 ? "…" : ""}`
      : over > 0
        ? `That is ${people(over)} too many for this week.`
        : "";

  async function invite(event: FormEvent) {
    event.preventDefault();
    if (busy || wrong || !fresh.length) return;
    setBusy(true);
    setError("");
    setNote("");
    const res = await api<Invites & { sent: number; skipped: number }>(`/api/forms/${formId}/invites`, "POST", { emails: fresh });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    const { sent, skipped, ...now } = res.data;
    setInvites(now);
    setText("");
    setNote([sent && `Invited ${people(sent)}.`, skipped && `${people(skipped)} weren't emailed, because they don't want invites or got too many this week.`.replace(/^1 person weren't/, "1 person wasn't")].filter(Boolean).join(" "));
  }

  return (
    <section>
      <h2 className="text-lg font-medium">Invite people by email</h2>
      <p id="invite-limit" className="mt-1 text-sm text-dim">
        {limit} Each person gets one email with your name and a link to the form.
      </p>
      <form onSubmit={invite} noValidate className="mt-3">
        <textarea
          className="control"
          rows={3}
          aria-label="Email addresses"
          aria-describedby="invite-limit invite-problem"
          aria-invalid={Boolean(wrong || error)}
          placeholder="asha@example.com, ravi@example.com"
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError("");
            setNote("");
          }}
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type={submitType} className="pill pill-solid min-h-10" disabled={busy || !live || !fresh.length || Boolean(wrong)}>
            {busy ? "Sending…" : fresh.length ? `Invite ${people(fresh.length)}` : "Invite people"}
          </button>
          <p id="invite-problem" role="alert" className="min-w-0 flex-1 text-sm wrap-anywhere text-bad empty:hidden">
            {wrong || error}
          </p>
          <p role="status" className="min-w-0 flex-1 text-sm text-dim empty:hidden">
            {note || (!wrong && !error && emails.length > fresh.length && `${people(emails.length - fresh.length)} already invited.`)}
          </p>
        </div>
      </form>
      {invites.people.length > 0 && (
        <div className="mt-4 text-sm">
          <PagedList name="Invited people" className="" size={5}>
            {invites.people.map(({ email, at }) => (
              <li key={email} className="flex items-center justify-between gap-4 border-t border-hair py-3">
                <span className="min-w-0 wrap-anywhere">{email}</span>
                <span className="shrink-0 text-dim">Invited {day.format(new Date(at))}</span>
              </li>
            ))}
          </PagedList>
        </div>
      )}
    </section>
  );
}
