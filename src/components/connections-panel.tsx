"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { api } from "@/lib/client";
import type { Connections } from "@/lib/connections";
import { MOST_SLACK } from "@/lib/slack";
import { CopyButton } from "./copy-button";

type Kind = "slack" | "sheets";
type Busy = "" | "connect" | "again" | "disconnect";

const when = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });
const responses = (n: number) => `${n.toLocaleString("en")} ${n === 1 ? "response" : "responses"}`;

function Out({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-ink underline underline-offset-4">
      {children}
    </a>
  );
}

/** Where else each new response goes: a Slack channel and a Google Sheet. Saved at once, apart from the form's own changes. */
export function ConnectionsPanel({ formId }: { formId: string }) {
  const url = `/api/forms/${formId}/connections`;
  const [now, setNow] = useState<Connections | null>(null);
  const [error, setError] = useState("");
  const open = useRef(true);

  useEffect(() => {
    open.current = true;
    api<Connections>(url, "GET").then((res) => {
      if (!open.current) return;
      if (res.ok) setNow(res.data);
      else setError(res.error);
    });
    return () => {
      open.current = false;
    };
  }, [url]);

  /** Asks for a change and shows what came of it. A long list of responses is added a part at a time, for as long as this is open. */
  async function ask(method: string, kind: Kind, link?: string): Promise<string> {
    let res = await api<Connections>(url, method, { kind, link });
    for (let left = Infinity; res.ok && open.current; ) {
      setNow(res.data);
      const { waiting = 0, problem = "" } = (kind === "sheets" && res.data.sheets) || {};
      if (!waiting || problem || waiting >= left) return "";
      left = waiting;
      res = await api<Connections>(url, "POST", { kind });
    }
    return res.ok ? "" : res.error;
  }

  const { slack, sheets, sheetsEmail } = now ?? {};
  return (
    <fieldset className="space-y-3">
      <legend className="sr-only">Connections</legend>
      <h2 className="font-medium">Connections</h2>
      <p role={error ? "alert" : undefined} className={error ? "text-bad" : "text-dim"}>
        {error || (now ? "New responses also go to the places you connect here." : "Loading…")}
      </p>
      {now && (
        <Place
          kind="slack"
          name="Slack"
          about={`Posts each new response in a channel, up to ${MOST_SLACK} an hour.`}
          field="Webhook URL"
          placeholder="https://hooks.slack.com/services/…"
          connected={slack && { ...slack, last: "Last message" }}
          again="Send a test"
          ask={ask}
        >
          <li>
            Open <Out href="https://api.slack.com/apps?new_app=1">api.slack.com/apps</Out>, press Create New App, and choose your workspace.
          </li>
          <li>Open Incoming Webhooks in the app, turn them on, and press Add New Webhook to Workspace.</li>
          <li>Choose the channel. Then copy the Webhook URL and paste it here. A first message shows that it works.</li>
        </Place>
      )}
      {(sheetsEmail || sheets) && (
        <Place
          kind="sheets"
          name="Google Sheets"
          about="Adds each response to a spreadsheet as a new row."
          field="Link to the spreadsheet"
          placeholder="https://docs.google.com/spreadsheets/d/…"
          connected={sheets && { ...sheets, last: "Last added" }}
          again={sheets?.problem ? "Try again" : sheets?.waiting ? "Add them now" : ""}
          ask={ask}
        >
          <li>
            Open your spreadsheet, or <Out href="https://sheets.new">make a new one</Out>, and press Share.
          </li>
          <li>
            Add this address as an Editor:
            <span className="mt-2 flex flex-wrap items-center gap-2 text-ink">
              <span className="min-w-0 wrap-anywhere">{sheetsEmail}</span>
              <CopyButton text={sheetsEmail ?? ""} label="Copy address" />
            </span>
          </li>
          <li>Copy the link of the spreadsheet and paste it here. One Forms makes a tab in it, with the responses so far, and writes only in that tab.</li>
        </Place>
      )}
    </fieldset>
  );
}

type PlaceProps = {
  kind: Kind;
  name: string;
  about: string;
  /** What to paste. */
  field: string;
  placeholder: string;
  connected?: { label: string; problem: string; lastAt: string | null; last: string; link?: string; waiting?: number } | null;
  /** What the button that tries once more says. None when there is nothing to try. */
  again: string;
  ask: (method: string, kind: Kind, link?: string) => Promise<string>;
  /** How to get the link, step by step. */
  children: ReactNode;
};

/** One of the places, connected or not. */
function Place({ kind, name, about, field, placeholder, connected, again, ask, children }: PlaceProps) {
  const id = useId();
  const [opened, setOpened] = useState(false);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState<Busy>("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  async function run(what: Exclude<Busy, "">, method: string) {
    if (busy) return;
    setBusy(what);
    setError("");
    setNote("");
    const problem = await ask(method, kind, what === "connect" ? link : undefined);
    setBusy("");
    setError(problem);
    if (problem) return;
    if (what === "connect") {
      setOpened(false);
      setLink("");
    }
    if (what === "again" && kind === "slack") setNote("Look for the test in the channel.");
  }

  function connect(event: FormEvent) {
    event.preventDefault();
    if (link.trim()) run("connect", "PUT");
  }

  const waiting = connected?.waiting ?? 0;
  const problem = error || connected?.problem;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3 rounded-xl border border-hair p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="font-medium">{name}</h3>
          <p className="wrap-anywhere text-dim">
            {!connected ? about : connected.link ? <Out href={connected.link}>{connected.label || "Open the spreadsheet"}</Out> : connected.label}
          </p>
        </div>
        {connected ? (
          <span className="flex-none rounded-full bg-raised px-3 py-1 text-[0.8125rem] font-medium">Connected</span>
        ) : (
          <button type="button" className="pill flex-none" aria-expanded={opened} disabled={busy !== ""} onClick={() => setOpened(!opened)}>
            {opened ? "Close" : "Connect"}
            <span className="sr-only"> {name}</span>
          </button>
        )}
      </div>

      {!connected && opened && (
        <form onSubmit={connect} noValidate className="space-y-3">
          <ol className="list-decimal space-y-2 pl-5 text-dim">{children}</ol>
          <label htmlFor={`${id}-link`} className="block font-medium">
            {field}
          </label>
          <input id={`${id}-link`} className="control" type="url" maxLength={2000} autoComplete="off" spellCheck={false} placeholder={placeholder} value={link} aria-invalid={Boolean(error)} aria-describedby={`${id}-problem`} onChange={(e) => setLink(e.target.value)} />
          <button type="submit" className="pill pill-solid" disabled={busy !== "" || !link.trim()}>
            {busy ? "Connecting…" : `Connect ${name}`}
          </button>
        </form>
      )}

      {connected && (
        <>
          <p role="status" className="text-dim empty:hidden">
            {waiting > 0 ? `${responses(waiting)} not added yet.` : (!problem && note) || (connected.lastAt && `${connected.last} ${when.format(new Date(connected.lastAt))}.`)}
          </p>
          <div className="flex flex-wrap gap-2">
            {again && (
              <button type="button" className="pill" disabled={busy !== ""} onClick={() => run("again", "POST")}>
                {busy === "again" || (busy === "connect" && waiting > 0) ? (kind === "slack" ? "Sending…" : "Adding…") : again}
              </button>
            )}
            <button type="button" className="pill" disabled={busy !== ""} onClick={() => run("disconnect", "DELETE")}>
              {busy === "disconnect" ? "Disconnecting…" : "Disconnect"}
              <span className="sr-only"> {name}</span>
            </button>
          </div>
        </>
      )}
      <p id={`${id}-problem`} role="alert" className="wrap-anywhere text-bad empty:hidden">
        {problem}
      </p>
    </div>
  );
}
