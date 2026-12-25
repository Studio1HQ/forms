"use client";

import { ArrowUpRight, BookOpen, CircleAlert, CircleCheck, CircleQuestionMark, Keyboard, Lightbulb, LoaderCircle, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CHANGES } from "@/lib/changelog";
import { SilverIcon } from "./silver";
import styles from "./help-menu.module.css";

const SHORTCUTS = [
  { name: "Search forms", keys: ["Ctrl", "K"] },
  { name: "Keyboard shortcuts", keys: ["Ctrl", "/"] },
  { name: "Undo in the editor", keys: ["Ctrl", "Z"] },
  { name: "Redo in the editor", keys: ["Ctrl", "Shift", "Z"] },
];

const Keys = ({ keys }: { keys: string[] }) => (
  <span className={styles.keys}>
    {keys.map((key) => (
      <kbd key={key}>{key}</kbd>
    ))}
  </span>
);

/** The question mark in the sidebar: help, shortcuts, status and what is new. */
export function HelpMenu({ className }: { className: string }) {
  const menu = useRef<HTMLDivElement>(null);
  const shortcuts = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState<"checking" | "up" | "down">("checking");

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.key !== "/" || document.querySelector("dialog[open]")) return;
      event.preventDefault();
      menu.current?.hidePopover();
      shortcuts.current?.showModal();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function check() {
    setStatus("checking");
    const res = await fetch("/api/health", { cache: "no-store" }).catch(() => null);
    setStatus(res?.ok ? "up" : "down");
  }

  const close = () => menu.current?.hidePopover();
  const away = <ArrowUpRight className={styles.away} size={16} aria-label="Opens in a new tab" />;
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label="Help"
        title="Help"
        popoverTarget="help-menu"
        onClick={(e) => {
          // Above the button, or beside it where the button is near the top.
          const box = e.currentTarget.getBoundingClientRect();
          const above = box.top > window.innerHeight / 2;
          const bottom = window.innerHeight - box.top + 10;
          Object.assign(
            menu.current!.style,
            above
              ? { top: "auto", bottom: `${bottom}px`, left: "0.625rem", maxHeight: `${box.top - 20}px` }
              : { top: `${box.top}px`, bottom: "auto", left: `${box.right + 10}px`, maxHeight: `${window.innerHeight - box.top - 10}px` },
          );
        }}
      >
        <CircleQuestionMark size={18} strokeWidth={2} aria-hidden="true" />
      </button>
      <div ref={menu} id="help-menu" popover="auto" role="group" aria-label="Help" data-theme="light" className={styles.menu} onToggle={(e) => e.newState === "open" && check()}>
        <Link href="/settings/requests?kind=question" onClick={close}>
          <MessageCircle size={18} aria-hidden="true" /> Contact support
        </Link>
        <a href="/docs" target="_blank" onClick={close}>
          <BookOpen size={18} aria-hidden="true" /> Docs {away}
        </a>
        <button
          type="button"
          onClick={() => {
            close();
            shortcuts.current?.showModal();
          }}
        >
          <Keyboard size={18} aria-hidden="true" /> Keyboard shortcuts <Keys keys={["Ctrl", "/"]} />
        </button>
        <div role="status" data-status={status}>
          {status === "checking" && <LoaderCircle size={18} aria-hidden="true" />}
          {status === "up" && <CircleCheck size={18} aria-hidden="true" />}
          {status === "down" && <CircleAlert size={18} aria-hidden="true" />}
          {{ checking: "Checking One Forms", up: "One Forms is working", down: "One Forms has a problem" }[status]}
        </div>
        <hr />
        <Link href="/settings/requests?kind=feature" onClick={close}>
          <Lightbulb size={18} aria-hidden="true" /> Request a feature
        </Link>
        <a href="https://github.com/Studio1HQ/forms" target="_blank" rel="noreferrer" onClick={close}>
          <SilverIcon name="github" size={18} color="currentColor" /> One Forms on GitHub {away}
        </a>
        <hr />
        <h2>What’s new</h2>
        <ul>
          {[...CHANGES.slice(0, 3).map((change) => change.title), "All changes"].map((title) => (
            <li key={title}>
              <a href="/docs#whats-new" target="_blank" onClick={close}>
                {title}
              </a>
            </li>
          ))}
        </ul>
      </div>
      <dialog ref={shortcuts} data-theme="light" aria-labelledby="shortcuts-title" className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-line p-6 text-sm backdrop:bg-black/60">
        <h2 id="shortcuts-title" className="text-xl font-medium tracking-tight">
          Keyboard shortcuts
        </h2>
        <ul className={styles.shortcuts}>
          {SHORTCUTS.map(({ name, keys }) => (
            <li key={name}>
              {name} <Keys keys={keys} />
            </li>
          ))}
        </ul>
        <div className="mt-6 flex justify-end">
          <button type="button" className="pill" onClick={() => shortcuts.current?.close()}>
            Close
          </button>
        </div>
      </dialog>
    </>
  );
}
