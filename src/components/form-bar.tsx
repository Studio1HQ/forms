"use client";

import { ChevronDown } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, use, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { api } from "@/lib/client";
import { under } from "@/lib/under";
import { remember, SHARED } from "@/lib/use-remembered";
import styles from "./form-bar.module.css";
import { FormContext } from "./form-context";
import { Going } from "./going";
import { toned } from "./icon-button";
import icon from "./icon-button.module.css";
import menuStyles from "./menu.module.css";
import { ResponsesMenu } from "./responses-menu";
import { SilverIcon, SilverTones, type IconName } from "./silver";

/** Loaded when they are first opened. */
const QrDialog = dynamic(() => import("./qr-dialog").then((m) => m.QrDialog), { ssr: false });
const LiveDialog = dynamic(() => import("./live-dialog").then((m) => m.LiveDialog), { ssr: false });

export type FormStatus = "draft" | "live" | "closed";
export type EditorTab = "questions" | "design" | "settings";
type Tab = EditorTab | "responses" | "insights";

const TABS: { key: Tab; label: string; icon: IconName; tone: string; path: string }[] = [
  { key: "questions", label: "Questions", icon: "questions", tone: "#1c7ed6", path: "" },
  { key: "design", label: "Design", icon: "design", tone: "#e8590c", path: "?view=design" },
  { key: "responses", label: "Responses", icon: "responses", tone: "#099268", path: "/responses" },
  { key: "insights", label: "Insights", icon: "insights", tone: "#c2255c", path: "/insights" },
  { key: "settings", label: "Settings", icon: "settings", tone: "#3b5b86", path: "?view=settings" },
];

/** The colours of the tools on the right. */
const TONE = { history: "#3b5b86", preview: "#0c8599", link: "#1c7ed6", share: "#e8590c", ticket: "#099268", stop: "#e03131" };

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
  /** Returns whether it worked. */
  onStatus: (status: FormStatus) => Promise<boolean>;
  /** A problem, shown under the bar, so it is in sight wherever the page is scrolled to. */
  notice?: ReactNode;
};

type Props = {
  id: string;
  slug: string;
  title: string;
  status: FormStatus;
  tab: Tab | "share";
  /** False for admins, who only see responses. */
  canEdit?: boolean;
  editor?: EditorTools;
};

/** 1,240 becomes 1.2K. */
const short = new Intl.NumberFormat("en", { notation: "compact" });
const SAVED = { saving: "Saving…", saved: "Saved", failed: "Not saved", pending: "Saving…" };

/** The top bar shared by every page about one form. */
export function FormBar({ id, slug, title, status, tab, canEdit = true, editor }: Props) {
  const router = useRouter();
  const [copied, setCopied] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ReactNode>("");
  const [qr, setQr] = useState(false);
  const [justLive, setJustLive] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const linkMenu = useRef<HTMLDivElement>(null);
  const responses = use(FormContext)?.responses ?? 0;
  const waiting = busy || Boolean(editor?.busy);

  async function copyLink() {
    linkMenu.current?.hidePopover();
    const done = await navigator.clipboard.writeText(`${window.location.origin}/f/${slug}`).then(() => true, () => false);
    setCopied(done ? "Copied" : "Couldn't copy");
    if (done) remember(SHARED);
    setTimeout(() => setCopied(""), 2000);
  }

  async function change(next: FormStatus) {
    menu.current?.hidePopover();
    if (editor) {
      if ((await editor.onStatus(next)) && next === "live") setJustLive(true);
      return;
    }
    setBusy(true);
    const res = await api(`/api/forms/${id}`, "PATCH", { status: next });
    setBusy(false);
    if (!res.ok) {
      // 422 means the form itself needs fixing.
      const closes = "closes" in res.fields;
      return setError(
        <>
          {res.error}{" "}
          {res.status === 422 && (
            <Link href={`/forms/${id}?view=${closes ? "settings" : "fix"}`} className="text-link">
              {closes ? "Open Settings" : "Fix it in Questions"}
            </Link>
          )}
        </>,
      );
    }
    setError("");
    if (next === "live") setJustLive(true);
    router.refresh();
  }

  return (
    <header className={styles.bar}>
      <SilverTones />
      <div className={styles.row}>
        <div className={styles.name}>
          {editor ? (
            <input className={styles.title} aria-label="Form name" title={title} placeholder="Untitled form" maxLength={200} disabled={editor.locked} value={title} onChange={(e) => editor.onRename(e.target.value)} />
          ) : (
            <p className={styles.title} title={title}>
              {title}
            </p>
          )}
          {(editor || status === "closed") && (
            <p className={styles.state}>
              {status === "closed" && <span>Closed</span>}
              {editor && (
                <span role="status" data-failed={editor.saved === "failed" || undefined}>
                  {SAVED[editor.saved]}
                </span>
              )}
            </p>
          )}
        </div>

        <nav aria-label="Form" className={styles.tabs}>
          {TABS.filter((t) => canEdit || t.key === "responses").map(({ key, label, icon: name, tone, path }) => (
            <Fragment key={key}>
              <Link
                href={`/forms/${id}${path}`}
                aria-current={key === tab ? "page" : undefined}
                onClick={(e) => {
                  if (!editor || key === "responses" || key === "insights" || e.ctrlKey || e.metaKey || e.shiftKey) return;
                  e.preventDefault();
                  editor.onTab(key);
                }}
              >
                <SilverIcon name={name} tone={tone} />
                {label}
                {key === "responses" && responses > 0 && <span className={styles.count}>{short.format(responses)}</span>}
                <Going />
              </Link>
              {key === "responses" && <ResponsesMenu id={id} />}
            </Fragment>
          ))}
        </nav>

        {canEdit && (
          <div className={styles.tools}>
            {editor && (
              <>
                <button type="button" className={`${icon.tool} ${styles.undo}`} {...toned(TONE.history)} aria-label="Undo" data-name="Undo" disabled={!editor.undo} onClick={editor.undo}>
                  <SilverIcon name="undo" tone={TONE.history} />
                </button>
                <button type="button" className={`${icon.tool} ${styles.wide}`} {...toned(TONE.history)} aria-label="Redo" data-name="Redo" disabled={!editor.redo} onClick={editor.redo}>
                  <SilverIcon name="redo" tone={TONE.history} />
                </button>
              </>
            )}
            <a href={`/forms/${id}/preview`} target="_blank" className={`${styles.named} ${styles.wide}`} onClick={editor?.onPreview}>
              <SilverIcon name="preview" tone={TONE.preview} />
              Preview
            </a>
            <button type="button" className={styles.named} aria-current={tab === "share" ? "page" : undefined} data-said={copied || undefined} popoverTarget="form-link" onClick={(e) => under(e.currentTarget, linkMenu.current!)}>
              <SilverIcon name="share" tone={TONE.share} />
              <span aria-live="polite">{copied || "Share"}</span>
            </button>
            {status === "live" ? (
              <button
                type="button"
                className="pill border border-line bg-transparent"
                popoverTarget="form-status"
                disabled={waiting}
                onClick={(e) => under(e.currentTarget, menu.current!)}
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
      {canEdit && (
        <div ref={linkMenu} id="form-link" popover="auto" className={menuStyles.menu}>
          <button type="button" onClick={copyLink}>
            <SilverIcon name="link" tone={TONE.link} />
            Copy link
          </button>
          <button
            type="button"
            onClick={() => {
              linkMenu.current?.hidePopover();
              setQr(true);
            }}
          >
            <SilverIcon name="qr" tone={TONE.preview} />
            QR code
          </button>
          <Link href={`/forms/${id}/share`} onClick={() => linkMenu.current?.hidePopover()}>
            <SilverIcon name="share" tone={TONE.share} />
            Embed and invite
          </Link>
          <Link href={`/forms/${id}/share?new=code`} onClick={() => linkMenu.current?.hidePopover()}>
            <SilverIcon name="ticket" tone={TONE.ticket} />
            Referral link
          </Link>
          <a href={`/forms/${id}/preview`} target="_blank" className={styles.narrow} onClick={editor?.onPreview}>
            <SilverIcon name="preview" tone={TONE.preview} />
            Preview
          </a>
        </div>
      )}
      {qr && <QrDialog link={`${window.location.origin}/f/${slug}`} title={title} live={status === "live"} onClose={() => setQr(false)} />}
      {justLive && !qr && <LiveDialog id={id} slug={slug} onQr={() => setQr(true)} onClose={() => setJustLive(false)} />}
      {status === "live" && canEdit && (
        <div ref={menu} id="form-status" popover="auto" className={menuStyles.menu}>
          <a href={`/f/${slug}`} target="_blank" rel="noreferrer">
            <SilverIcon name="open" tone={TONE.link} />
            Open form
          </a>
          <button type="button" onClick={() => change("closed")}>
            <SilverIcon name="stop" tone={TONE.stop} />
            Stop taking responses
          </button>
        </div>
      )}
      <p role="alert" className="pb-3 text-sm text-bad empty:hidden">
        {editor?.notice || error}
      </p>
    </header>
  );
}
