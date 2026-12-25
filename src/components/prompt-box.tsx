"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { askedIn } from "@/lib/questions";
import { BLANK, completion, matchTemplates, TEMPLATE_LIST, type TemplateEntry } from "@/lib/template-list";
import { toneOf } from "@/lib/template-tones";
import styles from "./prompt-box.module.css";
import { SilverIcon, SilverTones } from "./silver";

// Loaded when it is first opened, because it holds the questions of every template.
const TemplateGallery = dynamic(() => import("./template-gallery"), { ssr: false });

const PENDING = "pending-prompt";
const POPULAR = ["hackathon", "event", "feedback", "job", "interest", "project"];

/**
 * On the dashboard, suggests ready-made forms while someone types. That runs in the browser, without AI.
 * On the home page it is only a box: it keeps what was typed and goes to the login page.
 */
export function PromptBox({ signedIn, suggestions = false }: { signedIn: boolean; suggestions?: boolean }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  /** Where the suggestions have more room, and how tall they can be there. */
  const [place, setPlace] = useState({ up: false, height: 400 });
  const [gallery, setGallery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const matches = matchTemplates(text, 4);
  const options: TemplateEntry[] = matches.includes(BLANK) ? matches : [...matches, BLANK];
  const chosen = options[Math.min(active, options.length - 1)];
  const asked = askedIn(text).map((question) => question.name);
  const adds = asked.length > 0 && `With ${new Intl.ListFormat("en").format(asked)}`;
  const rest = signedIn ? completion(text, matches[0]) : "";
  const shown = signedIn && open && Boolean(text.trim()) && !busy;

  // Bring back what was typed on the home page before logging in.
  useEffect(() => {
    if (!signedIn) return;
    try {
      const pending = sessionStorage.getItem(PENDING);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage can't be read while server rendering
      if (pending) setText((now) => now || pending);
    } catch {}
  }, [signedIn]);

  function write(next: string) {
    setText(next);
    setActive(0);
    setOpen(true);
    const { top, bottom } = form.current!.getBoundingClientRect();
    const below = (window.visualViewport?.height ?? window.innerHeight) - bottom;
    const up = below < 340 && top > below;
    setPlace({ up, height: Math.max(140, (up ? top : below) - 20) });
  }

  function logIn() {
    try {
      sessionStorage.setItem(PENDING, text);
    } catch {}
    router.push("/login");
  }

  /** "typed" is the description, if the template was chosen because of it. */
  async function create(template: TemplateEntry, typed = "") {
    if (busy) return;
    if (!signedIn) return logIn();
    setBusy(true);
    setError("");
    const res = await api<{ id: string }>("/api/forms", "POST", { template: template.id, text: typed });
    if (!res.ok) {
      setBusy(false);
      setError(res.error);
      return;
    }
    try {
      sessionStorage.removeItem(PENDING);
    } catch {}
    router.push(`/forms/${res.data.id}`);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (text.trim()) create(chosen, text);
    } else if (e.key === "Tab" && !e.shiftKey && rest) {
      e.preventDefault();
      write(matches[0].name);
    } else if (shown && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      setActive((Math.min(active, options.length - 1) + (e.key === "ArrowDown" ? 1 : options.length - 1)) % options.length);
    } else if (shown && e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div>
      {signedIn && <SilverTones />}
      <div className={styles.anchor} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
        <form
          ref={form}
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) create(chosen, text);
          }}
        >
          <label htmlFor="prompt" className="sr-only">
            Describe the form you need
          </label>
          <span data-field className={styles.field}>
            {rest && (
              <span className={styles.ghost} aria-hidden="true">
                <span>{text}</span>
                {rest}
              </span>
            )}
            <textarea
              id="prompt"
              rows={3}
              maxLength={8000}
              value={text}
              onChange={(e) => write(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Describe the form you need"
              autoComplete="off"
              aria-autocomplete={signedIn ? "both" : undefined}
              aria-controls={shown ? "prompt-templates" : undefined}
              aria-activedescendant={shown ? `template-${chosen.id}` : undefined}
              className="block w-full resize-none bg-transparent focus:outline-none"
            />
          </span>
          <div className="mt-3 flex items-center justify-between gap-3">
            <button type="button" data-plus aria-haspopup={signedIn ? "dialog" : undefined} disabled={busy} onClick={() => (signedIn ? setGallery(true) : logIn())}>
              <span data-plus-icon>
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 1.500v9M1.500 6h9" />
                </svg>
              </span>
              <span>Templates</span>
            </button>
            <button className="pill pill-solid ml-auto" aria-label={busy ? undefined : "Create form"} data-empty={(!text.trim() && !busy) || undefined} disabled={!text.trim() || busy}>
              {busy ? "Opening…" : text.trim() && "Create form"}
              {!busy && (
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" />
                </svg>
              )}
            </button>
          </div>
        </form>

        {shown && (
          // Pressing the mouse here would take the focus from the box, which closes the list.
          <div
            data-theme="light"
            data-up={place.up || undefined}
            className={styles.menu}
            style={{ maxHeight: place.height }}
            onMouseDown={(e) => e.preventDefault()}
          >
            <div id="prompt-templates" role="listbox" aria-label="Templates">
              {options.map((entry) => (
                <div
                  key={entry.id}
                  id={`template-${entry.id}`}
                  ref={(row) => {
                    if (entry === chosen) row?.scrollIntoView({ block: "nearest" });
                  }}
                  role="option"
                  aria-selected={entry === chosen}
                  className={styles.option}
                  onClick={() => create(entry, text)}
                >
                  <SilverIcon name={entry.icon} size={18} tone={toneOf(entry.group)} />
                  <span>
                    <strong>{entry.name}</strong>
                    <span>{adds || entry.about}</span>
                  </span>
                  <kbd aria-hidden="true">Enter</kbd>
                </div>
              ))}
            </div>
            <button type="button" tabIndex={-1} className={styles.all} onClick={() => setGallery(true)}>
              All templates
            </button>
          </div>
        )}
        <p role="status" className="sr-only">
          {shown ? `${chosen.name}. ${options.length} templates.` : ""}
        </p>
      </div>
      <p role="alert" className="mt-3 text-sm text-bad empty:hidden">
        {error}
      </p>
      {suggestions && (
        <div data-ideas className="mt-4 flex flex-wrap justify-center gap-2">
          {TEMPLATE_LIST.filter((entry) => POPULAR.includes(entry.id)).map((entry) => (
            <button key={entry.id} type="button" className="pill" disabled={busy} onClick={() => create(entry)}>
              {entry.name}
            </button>
          ))}
        </div>
      )}
      {gallery && (
        <TemplateGallery busy={busy} error={error} onChoose={create} onClose={() => setGallery(false)} />
      )}
    </div>
  );
}
