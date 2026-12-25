"use client";

import { Check, ChevronDown, CircleStop, CloudAlert, CloudCheck, ExternalLink, Eye, Inbox, Link2, ListChecks, Palette, Redo2, RefreshCw, Settings, Undo2, UserPlus, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type MouseEvent } from "react";
import { api } from "@/lib/client";
import styles from "./form-bar.module.css";
import icon from "./icon-button.module.css";
import { SilverIcon, SilverLine } from "./silver";

export type FormStatus = "draft" | "live" | "closed";
export type EditorTab = "questions" | "design" | "settings";
type Tab = EditorTab | "responses";

const TABS: { key: Tab; label: string; Icon: LucideIcon; path: string }[] = [
  { key: "questions", label: "Questions", Icon: ListChecks, path: "" },
  { key: "design", label: "Design", Icon: Palette, path: "?view=design" },
  { key: "responses", label: "Responses", Icon: Inbox, path: "/responses" },
  { key: "settings", label: "Settings", Icon: Settings, path: "?view=settings" },
];

/** What only the editor can do, because it holds edits that aren't saved yet. */
type EditorTools = {
  saved: "saving" | "saved" | "failed" | "pending";
  busy: boolean;
  /** While AI rewrites the form. */
  locked: boolean;
  undo?: () => void;
  redo?: () => void;
  onRename: (title: string) => void;
  onTab: (tab: EditorTab) => void;
  onPreview: (event: MouseEvent<HTMLAnchorElement>) => void;
  onStatus: (status: FormStatus) => void;
};

type Props = {
  id: string;
  slug: string;
  title: string;
  status: FormStatus;
  tab: Tab | "share";
  /** False for admins, who only see responses. */
  owner?: boolean;
  editor?: EditorTools;
};

const SAVED = { saving: "Saving…", saved: "Saved", failed: "Not saved", pending: "" };

/** The top bar shared by every page about one form. */
export function FormBar({ id, slug, title, status, tab, owner = true, editor }: Props) {
  const router = useRouter();
  const [copied, setCopied] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const menu = useRef<HTMLDivElement>(null);
  const waiting = busy || Boolean(editor?.busy);

  async function copyLink() {
    const done = await navigator.clipboard.writeText(`${window.location.origin}/f/${slug}`).then(() => true, () => false);
    setCopied(done ? "Copied" : "Couldn't copy");
    setTimeout(() => setCopied(""), 2000);
  }

  async function change(next: FormStatus) {
    menu.current?.hidePopover();
    if (editor) return editor.onStatus(next);
    setBusy(true);
    const res = await api(`/api/forms/${id}`, "PATCH", { status: next });
    setBusy(false);
    setError(res.ok ? "" : res.error);
    if (res.ok) router.refresh();
  }

  return (
    <header className={styles.bar}>
      <SilverLine />
      <div className={styles.row}>
        <div className={styles.name}>
          {editor ? (
            <input className={styles.title} aria-label="Form name" title={title} placeholder="Untitled form" maxLength={200} disabled={editor.locked} value={title} onChange={(e) => editor.onRename(e.target.value)} />
          ) : (
            <p className={styles.title} title={title}>
              {title}
            </p>
          )}
          {status === "closed" && <span className="flex-none text-sm text-dim">Closed</span>}
        </div>

        <nav aria-label="Form" className={styles.tabs}>
          {TABS.filter((t) => owner || t.key === "responses").map(({ key, label, Icon, path }) => (
            <Link
              key={key}
              href={`/forms/${id}${path}`}
              aria-current={key === tab ? "page" : undefined}
              onClick={(e) => {
                if (!editor || key === "responses" || e.ctrlKey || e.metaKey || e.shiftKey) return;
                e.preventDefault();
                editor.onTab(key);
              }}
            >
              <SilverIcon Icon={Icon} />
              {label}
            </Link>
          ))}
        </nav>

        {owner && (
          <div className={styles.tools}>
            {editor && (
              <>
                <span role="status" className={`${icon.tool} ${styles.wide}`} data-name={SAVED[editor.saved]}>
                  {editor.saved === "saving" && <SilverIcon Icon={RefreshCw} />}
                  {editor.saved === "saved" && <SilverIcon Icon={CloudCheck} />}
                  {editor.saved === "failed" && <CloudAlert size={18} className="text-bad" aria-hidden="true" />}
                  <span className="sr-only">{SAVED[editor.saved]}</span>
                </span>
                <button type="button" className={`${icon.tool} ${styles.wide}`} aria-label="Undo" data-name="Undo" disabled={!editor.undo} onClick={editor.undo}>
                  <SilverIcon Icon={Undo2} />
                </button>
                <button type="button" className={`${icon.tool} ${styles.wide}`} aria-label="Redo" data-name="Redo" disabled={!editor.redo} onClick={editor.redo}>
                  <SilverIcon Icon={Redo2} />
                </button>
              </>
            )}
            <a href={`/forms/${id}/preview`} target="_blank" className={icon.tool} data-spare={status === "live" || undefined} aria-label="Preview" data-name="Preview" onClick={editor?.onPreview}>
              <SilverIcon Icon={Eye} />
            </a>
            <button type="button" className={`${icon.tool} ${styles.wide}`} aria-label="Copy responder link" data-name={copied || "Copy responder link"} onClick={copyLink}>
              {copied === "Copied" ? <SilverIcon Icon={Check} /> : <SilverIcon Icon={Link2} />}
              <span aria-live="polite" className="sr-only">
                {copied}
              </span>
            </button>
            <Link href={`/forms/${id}/share`} className={icon.tool} aria-label="Share" data-name="Share" aria-current={tab === "share" ? "page" : undefined}>
              <SilverIcon Icon={UserPlus} />
            </Link>
            {status === "live" ? (
              <button
                type="button"
                className="pill border border-line bg-transparent"
                popoverTarget="form-status"
                disabled={waiting}
                onClick={(e) => {
                  const box = e.currentTarget.getBoundingClientRect();
                  Object.assign(menu.current!.style, { top: `${box.bottom + 6}px`, right: `${document.documentElement.clientWidth - box.right}px` });
                }}
              >
                Published
                <ChevronDown size={16} aria-hidden="true" />
              </button>
            ) : (
              <button type="button" className="pill pill-solid" disabled={waiting} onClick={() => change("live")}>
                {status === "draft" ? "Publish" : "Reopen"}
              </button>
            )}
          </div>
        )}
      </div>
      {status === "live" && owner && (
        <div ref={menu} id="form-status" popover="auto" className={styles.menu}>
          <a href={`/f/${slug}`} target="_blank" rel="noreferrer">
            <SilverIcon Icon={ExternalLink} />
            Open form
          </a>
          <button type="button" onClick={() => change("closed")}>
            <SilverIcon Icon={CircleStop} />
            Stop taking responses
          </button>
        </div>
      )}
      <p role="alert" className="pb-3 text-sm text-bad empty:hidden">
        {error}
      </p>
    </header>
  );
}
