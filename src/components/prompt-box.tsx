"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { PENDING } from "@/lib/pending";
import { askedIn, needsWriting } from "@/lib/questions";
import { BLANK, completion, leftOver, matchTemplates, TEMPLATE_LIST, type TemplateEntry } from "@/lib/template-list";
import { toneOf } from "@/lib/template-tones";
import styles from "./prompt-box.module.css";
import { SilverIcon, SilverTones } from "./silver";

// Loaded when it is first opened, because it holds the questions of every template.
const TemplateGallery = dynamic(() => import("./template-gallery"), { ssr: false });

const POPULAR = ["hackathon", "event", "feedback", "job", "interest", "project"];
/** The answers to "What are you making?", for someone's first form. */
const FIRST: Record<string, string> = { event: "An event", hackathon: "A hackathon", feedback: "A feedback survey" };

/** Not a template: AI writes the form from what was typed. */
const WRITE = { id: "ai", name: "Write this form with AI", about: "Uses 1 credit" } as const;
type Option = TemplateEntry | typeof WRITE;

type Props = {
  signedIn: boolean;
  /** Buttons under the box: the popular templates, or the choices for a first form. */
  suggestions?: "popular" | "first";
  /** Whether AI can write a form: it is set up, and they have credits left. */
  ai?: boolean;
};

/**
 * On the dashboard, suggests ready-made forms while someone types. That runs in the browser, without AI.
 * AI is offered as one more choice. It comes first only when no template covers what they ask for.
 * On the home page it is only a box: it keeps what was typed and goes to the sign-up page.
 */
export function PromptBox({ signedIn, suggestions, ai = false }: Props) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  /** Where the suggestions have more room, and how tall they can be there. */
  const [place, setPlace] = useState({ up: false, height: 400 });
  const [gallery, setGallery] = useState(false);
  const [busy, setBusy] = useState<false | "opening" | "writing">(false);
  const [error, setError] = useState("");

  const matches = matchTemplates(text, 4);
  const templates = matches.includes(BLANK) ? matches : [...matches, BLANK];
  const uncovered = needsWriting(text, matches[0]);
  const writes = ai && (uncovered || leftOver(text, undefined).words > 1);
  // One click shouldn't cost a credit when a template does the same, or when the words mean nothing.
  const at = uncovered ? 0 : Math.max(1, matches.length);
  const options: Option[] = writes ? [...templates.slice(0, at), WRITE, ...templates.slice(at)] : templates;
  const chosen = options[Math.min(active, options.length - 1)];
  const asked = askedIn(text).map((question) => question.name);
  const adds = asked.length > 0 && `With ${new Intl.ListFormat("en").format(asked)}`;
  const rest = signedIn ? completion(text, matches[0]) : "";
  const shown = signedIn && open && Boolean(text.trim()) && !busy;

  // Bring back what was typed on the home page before logging in, with what can be made of it.
  useEffect(() => {
    if (!signedIn) return;
    const box = form.current?.querySelector("textarea");
    let pending: string | null = null;
    try {
      pending = sessionStorage.getItem(PENDING);
    } catch {}
    if (!pending || !box || box.value) return;
    box.focus();
    write(pending);
  }, [signedIn]);

  /** False once they have gone to another page, such as while AI was writing. */
  const here = useRef(false);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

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
    // Whoever typed something here is most likely new.
    router.push(text.trim() ? "/signup" : "/login");
  }

  /** "typed" is the description, if the template was chosen because of it. */
  async function create(option: Option, typed = "") {
    if (busy) return;
    if (!signedIn) return logIn();
    const written = option.id === "ai";
    setBusy(written ? "writing" : "opening");
    setError("");
    const res = await api<{ id: string }>("/api/forms", "POST", written ? { write: true, text: typed } : { template: option.id, text: typed });
    if (!res.ok) {
      setBusy(false);
      setError(res.error);
      // The templates are still there to choose from.
      if (written) {
        setActive(options.findIndex((other) => other.id !== "ai"));
        setOpen(true);
      }
      return;
    }
    try {
      sessionStorage.removeItem(PENDING);
    } catch {}
    if (here.current) router.push(`/forms/${res.data.id}`);
    // The new form is in the sidebar.
    else router.refresh();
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
            <button type="button" data-plus aria-haspopup={signedIn ? "dialog" : undefined} disabled={Boolean(busy)} onClick={() => (signedIn ? setGallery(true) : logIn())}>
              <span data-plus-icon>
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 1.500v9M1.500 6h9" />
                </svg>
              </span>
              <span>Templates</span>
            </button>
            <button className="pill pill-solid ml-auto" aria-label={busy ? undefined : "Create form"} data-empty={(!text.trim() && !busy) || undefined} disabled={!text.trim() || Boolean(busy)}>
              {busy ? (busy === "writing" ? "Writing…" : "Opening…") : text.trim() && "Create form"}
              {!busy && (
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" />
                </svg>
              )}
            </button>
          </div>
          {/* In the box, where the open list can't cover it. */}
          <p role="status" className="mt-3 text-sm text-dim empty:hidden">
            {busy === "writing" && "AI is writing your form. This can take a minute."}
          </p>
          <p role="alert" className="mt-3 text-sm text-bad empty:hidden">
            {error}
          </p>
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
            {uncovered && !ai && matches.length > 0 && <p className={styles.hint}>No template covers all of this. These come closest.</p>}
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
                  {entry.id === "ai" ? <SilverIcon name="ai" size={18} tone="#1c7ed6" /> : <SilverIcon name={entry.icon} size={18} tone={toneOf(entry.group)} />}
                  <span>
                    <strong>{entry.name}</strong>
                    <span>{entry.id === "ai" ? entry.about : adds || (entry === BLANK && !matches.length ? "No template fits this, so it starts without questions" : entry.about)}</span>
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
          {shown ? `${chosen.name}. ${options.length} choices.` : ""}
        </p>
      </div>
      {suggestions && (
        <div data-ideas className="mt-4 flex flex-wrap justify-center gap-2">
          {TEMPLATE_LIST.filter((entry) => (suggestions === "first" ? entry.id in FIRST : POPULAR.includes(entry.id))).map((entry) => (
            <button key={entry.id} type="button" className="pill" disabled={Boolean(busy)} onClick={() => create(entry)}>
              {suggestions === "first" ? FIRST[entry.id] : entry.name}
            </button>
          ))}
          {suggestions === "first" && (
            <button type="button" className="pill" disabled={Boolean(busy)} onClick={() => form.current?.querySelector("textarea")?.focus()}>
              Something else
            </button>
          )}
        </div>
      )}
      {gallery && (
        <TemplateGallery busy={Boolean(busy)} error={error} onChoose={create} onClose={() => setGallery(false)} />
      )}
    </div>
  );
}
