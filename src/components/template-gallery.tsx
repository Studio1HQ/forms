"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { isQuestion, type Field } from "@/lib/form";
import { BLANK, matchTemplates, TEMPLATE_LIST, type TemplateEntry } from "@/lib/template-list";
import { toneOf } from "@/lib/template-tones";
import { TEMPLATES } from "@/lib/templates";
import { SilverIcon, type IconName } from "./silver";
import styles from "./template-gallery.module.css";

const ENTRIES: readonly TemplateEntry[] = TEMPLATE_LIST;
const ALL = "All";
const ICONS: Record<string, IconName> = {
  [ALL]: "boxGrid",
  Events: "ticket",
  Submissions: "file",
  Marketing: "megaphone",
  Feedback: "chat",
  Hiring: "briefcase",
  People: "people",
  "IT and operations": "laptop",
  "Sales and service": "bag",
  Finance: "coin",
  "Legal and safety": "shield",
  Education: "book",
  Health: "medical",
  Community: "heart",
  "Property and travel": "home",
};
const GROUPS = Object.keys(ICONS);

/** Almost every form asks these, so the small pictures leave them out where something more telling is left. */
const USUAL = new Set(["first_name", "last_name", "name", "email", "phone", "organisation"]);

function questionsOf(entry: TemplateEntry) {
  const questions = TEMPLATES[entry.id].doc.fields.filter((field) => isQuestion(field.type));
  const telling = questions.filter((field) => !USUAL.has(field.id));
  return (telling.length > 1 ? telling : questions).slice(0, 3);
}

function Answer({ field }: { field: Field }) {
  switch (field.type) {
    case "radio":
    case "checkboxes":
      return field.options.slice(0, 3).map((option) => (
        <span key={option} className={styles.choice} data-square={field.type === "checkboxes" || undefined}>
          {option}
        </span>
      ));
    case "rating":
      return (
        <span className={styles.row}>
          {[1, 2, 3, 4, 5].map((n) => (
            <SilverIcon key={n} name="star" size={11} color={n < 5 ? "var(--tone)" : "#d3d6db"} />
          ))}
        </span>
      );
    case "scale":
      return (
        <span className={styles.row}>
          {[1, 2, 3, 4, 5].map((n) => (
            <i key={n} data-on={n === 4 || undefined} />
          ))}
        </span>
      );
    default:
      return <span className={styles.input} data-tall={field.type === "long_text" || undefined} />;
  }
}

function Preview({ entry }: { entry: TemplateEntry }) {
  if (entry === BLANK) {
    return (
      <span className={styles.preview} data-blank aria-hidden="true">
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M14 5v18M5 14h18" />
        </svg>
      </span>
    );
  }
  return (
    <span className={styles.preview} style={{ "--tone": toneOf(entry.group) } as CSSProperties} aria-hidden="true">
      <span className={styles.sheet}>
        <span className={styles.band} />
        <b>{TEMPLATES[entry.id].doc.title}</b>
        {questionsOf(entry).map((field) => (
          <span key={field.id} className={styles.question}>
            <span>{field.label}</span>
            <Answer field={field} />
          </span>
        ))}
      </span>
    </span>
  );
}

/** Every template in a window, by category, with a picture of its first questions. */
export default function TemplateGallery({ busy, error, onChoose, onClose }: { busy: boolean; error: string; onChoose: (entry: TemplateEntry) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [group, setGroup] = useState(ALL);
  const [query, setQuery] = useState("");

  // In the middle of the page beside the sidebar, not of the whole window.
  const [from, setFrom] = useState(0);
  useEffect(() => {
    const measure = () => setFrom(window.innerWidth < 1024 ? 0 : Math.max(0, document.querySelector("aside")?.getBoundingClientRect().right ?? 0));
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    dialog.current?.showModal();
    // On a phone this would open the keyboard over the templates.
    if (window.matchMedia("(pointer: fine)").matches) search.current?.focus();
  }, []);

  const wanted = query.trim();
  const found = matchTemplates(wanted, ENTRIES.length).filter((entry) => entry !== BLANK);
  const list = wanted ? found : ENTRIES.filter((entry) => entry !== BLANK && (group === ALL || entry.group === group));

  return (
    <dialog
      ref={dialog}
      data-theme="light"
      aria-labelledby="gallery-title"
      className={styles.gallery}
      style={{ "--from": `${from}px` } as CSSProperties}
      onClose={onClose}
      onMouseDown={(e) => e.target === dialog.current && dialog.current.close()}
    >
      <div className={styles.window}>
        <h2 id="gallery-title">Templates</h2>
        <label className={styles.search}>
          <span className="sr-only">Search templates</span>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <circle cx="7" cy="7" r="4.5" />
            <path d="m10.500 10.500 3 3" />
          </svg>
          <input ref={search} type="search" value={query} maxLength={200} placeholder="Search" onChange={(e) => setQuery(e.target.value)} />
        </label>
        <button type="button" className={styles.close} aria-label="Close" onClick={() => dialog.current?.close()}>
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
            <path d="m4.500 4.500 9 9M13.500 4.500l-9 9" />
          </svg>
        </button>
        <nav aria-label="Categories" className={styles.groups}>
          {GROUPS.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={!wanted && group === name}
              onClick={() => {
                setGroup(name);
                setQuery("");
              }}
            >
              <SilverIcon name={ICONS[name]} size={18} tone={toneOf(name)} />
              {name}
            </button>
          ))}
        </nav>
        {/* The key starts a new list at its top. */}
        <div key={wanted ? "search" : group} className={styles.list}>
          {[BLANK, ...list].map((entry) => (
            <button key={entry.id} type="button" disabled={busy} title={entry.about} onClick={() => onChoose(entry)}>
              <Preview entry={entry} />
              <strong>
                <SilverIcon name={entry.icon} size={16} tone={toneOf(entry.group)} />
                {entry.name}
              </strong>
            </button>
          ))}
        </div>
        <p role="alert">{error}</p>
      </div>
    </dialog>
  );
}
