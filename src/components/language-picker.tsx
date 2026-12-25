"use client";

import { useEffect, useRef, useState } from "react";
import { LANGUAGES, type LanguageCode } from "@/lib/languages";
import { googleTranslate, showEnglish, support, translate } from "@/lib/translate-page";
import styles from "./doc-page.module.css";

const KEY = "language";
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Shows the docs, privacy policy and terms in another language. */
export function LanguagePicker() {
  const dialog = useRef<HTMLDialogElement>(null);
  const latest = useRef<LanguageCode>("en");
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");

  async function show(code: LanguageCode) {
    const page = document.querySelector("main")!;
    latest.current = code;
    if (code === "en") {
      showEnglish(page);
      setLanguage("en");
      setStatus("");
      return;
    }
    setStatus("Translating…");
    try {
      await translate(page, code, () => latest.current === code);
      if (latest.current !== code) return;
      setLanguage(code);
      setStatus("Translated automatically. The English version is the one that applies.");
    } catch {
      if (latest.current !== code) return;
      latest.current = "en";
      showEnglish(page);
      setLanguage("en");
      setStatus("That translation didn't work. Try again.");
    }
  }

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(KEY);
    } catch {}
    const code = LANGUAGES.find(([id]) => id === saved)?.[0];
    // A language that still needs a download waits for a click.
    if (code && code !== "en") {
      support(code).then((state) => {
        if (state === "available") void show(code);
      });
    }
    return () => {
      latest.current = "en";
    };
  }, []);

  async function pick(code: LanguageCode) {
    dialog.current?.close();
    if (code !== "en" && (await support(code)) === "unavailable") {
      if (/^(localhost|127\.)/.test(window.location.hostname)) setStatus("This browser can't translate the page. Chrome or Edge on a computer can.");
      else window.location.assign(googleTranslate(code));
      return;
    }
    try {
      localStorage.setItem(KEY, code);
    } catch {}
    await show(code);
  }

  const found = LANGUAGES.filter(([, own, name]) => plain(`${own} ${name}`).includes(plain(query.trim())));
  const current = LANGUAGES.find(([code]) => code === language)!;
  return (
    <>
      <button
        type="button"
        className={styles.language}
        aria-haspopup="dialog"
        aria-label={`Language: ${current[2]}`}
        onClick={() => {
          setQuery("");
          dialog.current?.showModal();
          dialog.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "center" });
        }}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
          <circle cx="8" cy="8" r="6.25" />
          <ellipse cx="8" cy="8" rx="2.75" ry="6.25" />
          <path d="M1.75 8h12.5" />
        </svg>
        <span lang={language}>{current[1]}</span>
      </button>
      <p role="status" className={styles.status}>
        {status}
      </p>
      <dialog ref={dialog} className={styles.languages} aria-labelledby="language-title" onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}>
        <div>
          <header>
            <h2 id="language-title">Select language</h2>
            <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}>
              <svg width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                <path d="m2 2 10 10M12 2 2 12" />
              </svg>
            </button>
          </header>
          <ul>
            {found.map(([code, own, name]) => (
              <li key={code}>
                <button type="button" aria-current={code === language || undefined} onClick={() => pick(code)}>
                  <span>
                    <b lang={code}>{own}</b>
                    <small>{name}</small>
                  </span>
                  {code === language && (
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="m3.500 8.500 3 3 6-7" />
                    </svg>
                  )}
                </button>
              </li>
            ))}
            {found.length === 0 && <li className={styles.none}>No language matches.</li>}
          </ul>
          <input type="search" aria-label="Search languages" placeholder="Search" autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
      </dialog>
    </>
  );
}
