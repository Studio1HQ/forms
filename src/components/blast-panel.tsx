"use client";

import { Megaphone } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { BLAST_TEXT, EVERYONE, type Audience } from "@/lib/blast-people";
import type { Allowance, Blast } from "@/lib/blasts";
import { api } from "@/lib/client";
import type { Design } from "@/lib/design";
import { blast as letterOf } from "@/lib/email-templates";
import { PagedList } from "./paged-list";
import { Popup } from "./popup";
import { styledBox, StyledSetting } from "./text-tools";

type Draft = { subject: string; message: string; audience: Audience };
type Props = {
  formId: string;
  about: { form: string; design?: Design; branded: boolean; by: string; from: string };
  /** The questions whose answers make groups. */
  questions: { id: string; label: string; choices: string[] }[];
  /** The referral codes that people came by. */
  codes: { id: string; name: string }[];
  /** Whether anyone has responded. */
  any: boolean;
  initial: Blast[];
};

const number = new Intl.NumberFormat("en");
const day = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
const people = (n: number) => `${number.format(n)} ${n === 1 ? "person" : "people"}`;
const EMPTY: Draft = { subject: "", message: "", audience: EVERYONE };
/** In the preview and tests, the link that stops messages belongs to nobody. */
const NOBODY = "00000000-0000-4000-8000-000000000000";

/** Emails the people who answered a form, and shows what was sent before. */
export function BlastPanel({ any, initial, ...rest }: Props) {
  const { formId } = rest;
  const [list, setList] = useState(initial);
  // Kept here, so closing the window by accident doesn't lose what was written.
  const [draft, setDraft] = useState(EMPTY);
  const [writing, setWriting] = useState(false);
  const [sending, setSending] = useState("");
  const [problem, setProblem] = useState<{ id: string; text: string } | null>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!sending) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [sending]);

  /** Asks the server to email the next people, until everyone has it or something stops it. */
  async function send(blast: Blast) {
    const show = (now: Blast) => setList((all) => (all.some((b) => b.id === now.id) ? all.map((b) => (b.id === now.id ? now : b)) : [now, ...all]));
    show(blast);
    setSending(blast.id);
    setProblem(null);
    for (let left = blast.waiting; left > 0; ) {
      const res = await api<{ blast: Blast; problem?: string }>(`/api/forms/${formId}/blasts/${blast.id}/send`, "POST");
      const stopped = res.ok ? res.data.problem : res.error;
      if (res.ok) show(res.data.blast);
      if (stopped) setProblem({ id: blast.id, text: stopped });
      if (!res.ok || stopped) break;
      left = res.data.blast.waiting;
    }
    setSending("");
  }

  return (
    <section className="rounded-[1.25rem] border border-hair p-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span className="grid size-10 flex-none place-items-center rounded-full bg-raised">
          <Megaphone size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 basis-52">
          <h2 className="font-headline font-medium">Send a blast</h2>
          <p className="text-sm text-dim">{any ? "Email everyone who responded, or some of them, all at once." : "Once people have responded, you can email all of them at once."}</p>
        </div>
        <button ref={button} type="button" className="pill pill-solid" disabled={!any || Boolean(sending)} onClick={() => setWriting(true)}>
          {draft.subject || draft.message ? "Continue writing" : "Write a message"}
        </button>
      </div>
      {list.length > 0 && (
        <div className="mt-5 text-sm">
          <PagedList name="Sent messages" className="" size={5}>
            {list.map((blast) => (
              <Row key={blast.id} blast={blast} active={sending === blast.id} busy={Boolean(sending)} problem={problem?.id === blast.id ? problem.text : ""} onContinue={() => send(blast)} />
            ))}
          </PagedList>
        </div>
      )}
      {writing && (
        <Writer
          {...rest}
          draft={draft}
          onChange={setDraft}
          onClose={() => {
            setWriting(false);
            button.current?.focus();
          }}
          onMade={(blast) => {
            setWriting(false);
            setDraft(EMPTY);
            send(blast);
          }}
        />
      )}
    </section>
  );
}

function Row({ blast, active, busy, problem, onContinue }: { blast: Blast; active: boolean; busy: boolean; problem: string; onContinue: () => void }) {
  const { subject, audience, at, sent, waiting, skipped } = blast;
  const total = sent + waiting;
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-hair py-3 last:pb-0">
      <div className="min-w-0 flex-1 basis-60">
        <p className="font-medium wrap-anywhere">{subject}</p>
        <p className="text-dim wrap-anywhere">
          {audience} · {day.format(new Date(at))}
        </p>
        {skipped > 0 && <p className="text-dim">{people(skipped)} left out: no more messages wanted, or the address doesn’t work.</p>}
        {problem && !active && (
          <p role="alert" className="mt-1 text-bad">
            {problem}
          </p>
        )}
      </div>
      <div className="flex flex-none flex-wrap items-center gap-3">
        <p role="status" className="tabular-nums">
          {waiting === 0 ? `Sent to ${people(sent)}` : `${active ? "Sending" : "Sent"} ${number.format(sent)} of ${number.format(total)}`}
        </p>
        {waiting > 0 && !active && (
          <button type="button" className="pill" disabled={busy} onClick={onContinue}>
            Continue
          </button>
        )}
      </div>
      {active && (
        <div className="basis-full">
          <div role="progressbar" aria-label="Sent so far" aria-valuemin={0} aria-valuemax={total} aria-valuenow={sent} className="h-1.5 overflow-hidden rounded-full bg-raised">
            <div className="h-full rounded-full bg-ink transition-[width]" style={{ width: `${(sent / Math.max(1, total)) * 100}%` }} />
          </div>
          <p className="mt-1.5 text-dim">Keep this page open until everyone has it. If you close it, you can continue here later.</p>
        </div>
      )}
    </li>
  );
}

type Reach = { key: string; people: number; stopped: number; allowance?: Allowance; error?: string };
type WriterProps = Omit<Props, "any" | "initial"> & { draft: Draft; onChange: (draft: Draft) => void; onClose: () => void; onMade: (blast: Blast) => void };

/** Who gets it, what it says, how it looks, and the button that sends it. */
function Writer({ formId, about, questions, codes, draft, onChange, onClose, onMade }: WriterProps) {
  const id = useId();
  const { subject, message, audience } = draft;
  const [reach, setReach] = useState<Reach | null>(null);
  const [test, setTest] = useState<{ sending?: true; sent?: string; error?: string }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // The same until something changes, so pressing Send again after a lost answer doesn't email people twice.
  const blastId = useRef("");
  const url = `/api/forms/${formId}/blasts`;

  function change(next: Partial<Draft>) {
    blastId.current = "";
    setError("");
    onChange({ ...draft, ...next });
  }
  const choose = (next: Partial<Audience>) => change({ audience: { ...audience, ...next } });

  const key = JSON.stringify(audience);
  useEffect(() => {
    let current = true;
    api<Omit<Reach, "key">>(`${url}/reach`, "POST", JSON.parse(key)).then((res) => {
      if (current) setReach(res.ok ? { key, ...res.data } : { key, people: 0, stopped: 0, error: res.error });
    });
    return () => {
      current = false;
    };
  }, [url, key]);
  const now = reach?.key === key ? reach : null;

  // Follows the typing a moment later. This page may only show pictures from its own site, which has the same ones as the emails' address.
  const html = letterOf({ ...about, subject: subject.trim() || "Subject", message: message.trim() || "Your message", origin: window.location.origin, token: NOBODY }).html.replace(/(<img src=")https?:\/\/[^/"]+/g, `$1${window.location.origin}`);
  const [shown, setShown] = useState(html);
  useEffect(() => {
    const timer = setTimeout(() => setShown(html), 300);
    return () => clearTimeout(timer);
  }, [html]);

  const written = Boolean(subject.trim() && message.trim());
  const allowance = now?.allowance;
  const over = Boolean(now && allowance && now.people > allowance.left);
  const until = allowance?.until && day.format(new Date(allowance.until));
  const limit = !allowance ? "" : until ? `You can email ${number.format(allowance.left)} more ${allowance.left === 1 ? "person" : "people"} until ${until}.` : `You can email ${people(allowance.most)} a month.`;
  const question = questions.find((q) => q.id === audience.question);

  async function sendTest() {
    setTest({ sending: true });
    const res = await api<{ to: string }>(`${url}/test`, "POST", { subject, message });
    setTest(res.ok ? { sent: res.data.to } : { error: res.error });
  }

  async function send() {
    if (!now || busy) return;
    setBusy(true);
    setError("");
    blastId.current ||= crypto.randomUUID();
    const res = await api<{ blast: Blast }>(url, "POST", { id: blastId.current, subject, message, audience, people: now.people });
    setBusy(false);
    if (res.ok) return onMade(res.data.blast);
    setError(res.error);
    // Somebody answered or stopped messages just now: the button says the new number.
    if (res.status === 422) {
      const again = await api<Omit<Reach, "key">>(`${url}/reach`, "POST", audience);
      if (again.ok) setReach({ key, ...again.data });
    }
  }

  return (
    <Popup title="Send a blast" close="Close" onClose={onClose}>
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          {/* The answers sit beside their question, and the codes on a line of their own. */}
          <div className={question ? "" : "sm:col-span-2"}>
            <label htmlFor={`${id}-who`} className="mb-2 block font-medium">
              Who gets it
            </label>
            <select id={`${id}-who`} className="control" value={question ? question.id : ""} onChange={(e) => choose({ question: e.target.value, answer: questions.find((q) => q.id === e.target.value)?.choices[0] ?? "" })}>
              <option value="">Everyone who responded</option>
              {questions.length > 0 && (
                <optgroup label="People with one answer to">
                  {questions.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.label}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>
          {question && (
            <div>
              <label htmlFor={`${id}-answer`} className="mb-2 block font-medium">
                Their answer
              </label>
              <select id={`${id}-answer`} className="control" value={audience.answer} onChange={(e) => choose({ answer: e.target.value })}>
                {question.choices.map((choice) => (
                  <option key={choice}>{choice}</option>
                ))}
              </select>
            </div>
          )}
        </div>
        {codes.length > 0 && (
          <div>
            <label htmlFor={`${id}-code`} className="mb-2 block font-medium">
              Came from
            </label>
            <select id={`${id}-code`} className="control" value={audience.referral} onChange={(e) => choose({ referral: e.target.value })}>
              <option value="">Anywhere</option>
              {codes.map((code) => (
                <option key={code.id} value={code.id}>
                  {code.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <p role="status" className={now?.error || over ? "text-bad" : "text-dim"}>
          {!now
            ? "Counting…"
            : now.error
              ? now.error
              : `${now.people ? `Reaches ${people(now.people)}, each once.` : "Nobody in this group gave an email address."}${now.stopped ? ` ${people(now.stopped)} asked for no more messages.` : ""} ${over ? `That is more than you can send. ${limit}` : limit}`}
        </p>
      </div>
      <div>
        <label htmlFor={`${id}-subject`} className="mb-2 block font-medium">
          Subject
        </label>
        <input id={`${id}-subject`} className="control" maxLength={BLAST_TEXT.subject} placeholder="The venue has changed" value={subject} onChange={(e) => change({ subject: e.target.value })} />
      </div>
      <div className="space-y-2">
        <StyledSetting label="Message" lists>{(box) => <textarea id={box} rows={7} className="control" maxLength={BLAST_TEXT.message} value={message} onChange={(e) => change({ message: e.target.value })} {...styledBox} />}</StyledSetting>
        <p className="text-dim">Start a line with - for a list, 1. for a numbered one, or ## for a heading. Leave an empty line between paragraphs.</p>
      </div>
      <iframe title="How the email looks" sandbox="" srcDoc={shown} className="h-96 w-full rounded-lg border border-hair" />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="pill" disabled={!written || test.sending} onClick={sendTest}>
          {test.sending ? "Sending…" : "Send me a test"}
        </button>
        <p role="status" className={test.error ? "text-bad" : "text-dim"}>
          {test.error ?? (test.sent ? `Sent to ${test.sent}.` : `Replies go to ${about.from}.`)}
        </p>
      </div>
      <div className="space-y-3 border-t border-hair pt-5">
        <button type="button" className="pill pill-solid min-h-10" disabled={!written || !now?.people || over || busy} onClick={send}>
          {busy ? "Starting…" : now?.people ? `Send to ${people(now.people)}` : "Send"}
        </button>
        <p role="alert" className="text-bad empty:hidden">
          {error}
        </p>
        <p className="text-dim">{written ? "Emails can’t be taken back once they are sent." : "Write a subject and a message first."}</p>
      </div>
    </Popup>
  );
}
