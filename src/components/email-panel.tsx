"use client";

import { useEffect, useId, useState } from "react";
import { api } from "@/lib/client";
import { confirmationFor } from "@/lib/email-templates";
import { confirmationOf, emailsOf, MOST_NOTICES, normalizeDoc, type FormDoc } from "@/lib/form";
import styles from "./editor.module.css";
import { styledBox, StyledSetting } from "./text-tools";

type Emails = NonNullable<FormDoc["emails"]>;
type Props = { formId: string; doc: FormDoc; plan: { unbranded: boolean; doneLink: boolean }; onChange: (emails: Emails) => void };

/** Which emails go out when a response arrives, and what the one to the person who answered says. */
export function EmailPanel({ formId, doc, plan, onChange }: Props) {
  const emails = emailsOf(doc);
  const [writing, setWriting] = useState(false);
  const asks = doc.fields.some((field) => field.type === "email");
  const rows = [
    { key: "confirm", label: "Email people a confirmation", about: asks ? "Sent to the address they enter." : "Add an Email question so there is an address to send it to." },
    { key: "notify", label: "Email me new responses", about: `Sent to the person who made the form, up to ${MOST_NOTICES} a day.` },
  ] as const;
  return (
    <fieldset className="space-y-3">
      <legend className="sr-only">Emails</legend>
      <h2 className="font-medium">Emails</h2>
      {rows.map(({ key, label, about }) => (
        <div key={key} className="space-y-3">
          <label className="flex items-start justify-between gap-4">
            <span>
              {label}
              <span className="block text-dim">{about}</span>
            </span>
            <input type="checkbox" role="switch" className={`${styles.switch} shrink-0`} checked={emails[key]} onChange={(e) => onChange({ ...emails, [key]: e.target.checked })} />
          </label>
          {key === "confirm" && emails.confirm && (
            <>
              <button type="button" className="pill" aria-expanded={writing} onClick={() => setWriting(!writing)}>
                {writing ? "Close the email" : "Edit the email"}
              </button>
              {writing && <Writer formId={formId} doc={doc} plan={plan} emails={emails} onChange={onChange} />}
            </>
          )}
        </div>
      ))}
    </fieldset>
  );
}

/** The confirmation's own words, how it will look, and a test to one's own address. */
function Writer({ formId, doc, plan, emails, onChange }: Props & { emails: Emails }) {
  const id = useId();
  const [test, setTest] = useState<{ sending?: true; sent?: string; error?: string }>({});
  const usual = confirmationOf({ ...doc, emails: undefined });
  const words = (key: "subject" | "title" | "message", maxLength: number) => ({
    className: "control",
    maxLength,
    placeholder: usual[key],
    value: emails[key] ?? "",
    onChange: (e: { target: { value: string } }) => onChange({ ...emails, [key]: e.target.value }),
  });

  // Follows the typing a moment later, since each change draws the whole email again.
  // This page may only show pictures from its own site, which has the same ones as the emails' address.
  const html = confirmationFor(normalizeDoc(doc), plan).html.replace(/(<img src=")https?:\/\/[^/"]+/g, `$1${window.location.origin}`);
  const [shown, setShown] = useState(html);
  useEffect(() => {
    const timer = setTimeout(() => setShown(html), 300);
    return () => clearTimeout(timer);
  }, [html]);

  async function sendTest() {
    setTest({ sending: true });
    const res = await api<{ to: string }>(`/api/forms/${formId}/test-email`, "POST", { doc });
    setTest(res.ok ? { sent: res.data.to } : { error: res.error });
  }

  return (
    <div className="space-y-4 rounded-xl border border-hair p-4">
      <p className="text-dim">Leave a box empty to use the words people see after submitting. The email always says which form it is about.</p>
      <div>
        <label htmlFor={`${id}-subject`} className="mb-2 block font-medium">
          Subject
        </label>
        <input id={`${id}-subject`} {...words("subject", 150)} />
      </div>
      <div>
        <label htmlFor={`${id}-title`} className="mb-2 block font-medium">
          Email heading
        </label>
        <input id={`${id}-title`} {...words("title", 200)} />
      </div>
      <StyledSetting label="Email message" lists>{(box) => <textarea id={box} rows={6} {...words("message", 2000)} {...styledBox} />}</StyledSetting>
      <p className="text-dim">Start a line with - for a list, 1. for a numbered one, or ## for a heading. Leave an empty line between paragraphs.</p>
      <iframe title="How the email looks" sandbox="" srcDoc={shown} className="h-96 w-full rounded-lg border border-hair" />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="pill" disabled={test.sending} onClick={sendTest}>
          {test.sending ? "Sending…" : "Send me a test"}
        </button>
        <p role="status" className={test.error ? "text-bad" : "text-dim"}>
          {test.error ?? (test.sent && `Sent to ${test.sent}.`)}
        </p>
      </div>
    </div>
  );
}
