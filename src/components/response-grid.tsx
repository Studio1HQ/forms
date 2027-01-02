"use client";

import { ChevronLeft, ChevronRight, Maximize2, Star, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { SLICES } from "@/lib/chart-image";
import { displayAnswer, type StoredAnswer } from "@/lib/form";
import { pictureOf, type Column } from "@/lib/responses";
import { under } from "@/lib/under";
import { Answer } from "./answer";
import { Going } from "./going";
import { LocalTime } from "./local-time";
import { firstLetter, toneOf } from "./org-mark";
import styles from "./response-grid.module.css";
import { SilverIcon } from "./silver";
import { TYPE_ICONS } from "./type-icons";

export type GridRow = {
  id: string;
  name: string;
  email: string;
  /** An ISO date. */
  at: string;
  /** The page with only this response. */
  href: string;
  /** How many responses came from this address, if more than one. */
  sent?: number;
  /** The community whose referral code it came with. */
  from: string | null;
  answers: StoredAnswer[];
};

const newTab = { target: "_blank", rel: "noopener noreferrer" };
const whoSent = ({ name, email }: GridRow) => name || email || "No name given";
const isAddress = (text: string) => /^https?:\/\/\S+$/.test(text);
/** An address without the parts that all of them have. */
const bare = (address: string) => address.replace(/^https?:\/\/(?:www\.)?/, "").replace(/\/$/, "");

/** Choices as tags, in the colours that a pie of them has. */
function Tags({ answer, options = [] }: { answer: StoredAnswer; options?: string[] }) {
  const values = Array.isArray(answer.value) ? answer.value : [displayAnswer(answer.value)];
  return values.map((value) => (
    <span key={value} className={styles.tag} style={{ "--tone": SLICES[options.indexOf(value)] } as CSSProperties}>
      {value}
    </span>
  ));
}

/** An answer on one line. */
function Brief({ formId, column, answer, sentAt }: { formId: string; column: Column; answer?: StoredAnswer; sentAt: Date }) {
  const text = displayAnswer(answer?.value);
  if (!answer || !text) return null;
  if (column.tags) return <Tags answer={answer} options={column.options} />;
  if (answer.type === "rating") {
    return (
      <span className={styles.rating}>
        <Star size={14} fill="currentColor" aria-hidden="true" /> {text}
      </span>
    );
  }
  if (pictureOf(answer, sentAt)) return <Answer formId={formId} answer={answer} sentAt={sentAt} />;
  if (isAddress(text)) {
    return (
      <a href={text} {...newTab} title={text}>
        {bare(text)}
      </a>
    );
  }
  // More than this never fits on the line. All of it is in the panel.
  return text.slice(0, 200);
}

const Avatar = ({ row }: { row: GridRow }) => (
  <i className={styles.avatar} style={{ "--tone": toneOf(row.email || row.name || row.id) } as CSSProperties} aria-hidden="true">
    {firstLetter(whoSent(row))}
  </i>
);

type PanelProps = { formId: string; columns: Column[]; row: GridRow; /** "3 of 100". */ place: string; /** Goes to the response above or below, if there is one. */ back?: () => void; next?: () => void; onClose: () => void };

/** All of one response, beside the table. */
function Panel({ formId, columns, row, place, back, next, onClose }: PanelProps) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => panel.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || document.querySelector("dialog[open], :popover-open")) return;
      const act = { Escape: onClose, ArrowLeft: back, ArrowRight: next }[event.key];
      if (!act) return;
      event.preventDefault();
      act();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [back, next, onClose]);

  const tags = new Map(columns.filter((column) => column.tags).map((column) => [column.id, column.options]));
  return (
    <div ref={panel} role="dialog" aria-label={`Response from ${whoSent(row)}`} tabIndex={-1} className={styles.panel}>
      <nav aria-label="Other responses">
        <button type="button" aria-label="Previous response" title="Previous response" disabled={!back} onClick={back}>
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <span>{place}</span>
        <button type="button" aria-label="Next response" title="Next response" disabled={!next} onClick={next}>
          <ChevronRight size={20} aria-hidden="true" />
        </button>
        <Link href={row.href} aria-label="Open on its own page" title="Open on its own page">
          <Maximize2 size={17} aria-hidden="true" />
        </Link>
        <button type="button" aria-label="Close" title="Close" onClick={onClose}>
          <X size={20} aria-hidden="true" />
        </button>
      </nav>
      {/* A new response starts from its top. */}
      <div key={row.id}>
        <header>
          <Avatar row={row} />
          <div>
            <h2>{whoSent(row)}</h2>
            {row.name && row.email && <p>{row.email}</p>}
          </div>
        </header>
        <p className={styles.facts}>
          <LocalTime at={row.at} />
          {row.from && <span>From {row.from}</span>}
          {row.sent && <span>{row.sent} from this email</span>}
        </p>
        <dl>
          {row.answers.map((answer) => {
            const text = displayAnswer(answer.value);
            return (
              <div key={answer.id}>
                <dt>{answer.label}</dt>
                <dd>
                  {!text ? (
                    <span className="text-dim">No answer</span>
                  ) : tags.has(answer.id) ? (
                    <Tags answer={answer} options={tags.get(answer.id)} />
                  ) : isAddress(text) ? (
                    <a href={text} {...newTab} title={text} className={styles.address}>
                      {bare(text)}
                    </a>
                  ) : (
                    <Answer formId={formId} answer={answer} sentAt={new Date(row.at)} large />
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
    </div>
  );
}

type Props = {
  formId: string;
  /** Each with its description, and the page with everyone's answer to it. A question that was deleted has no such page. */
  columns: (Column & { help?: string; href?: string })[];
  rows: GridRow[];
  /** The arrows to other pages, if there are any. */
  children?: ReactNode;
};

/** The responses as a table. Everything stays on one line, however long it is. Pressing a row opens all of its answers, and pressing a question shows all of it. */
export function ResponseGrid({ formId, columns, rows, children }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  // The open response is part of the address, so Back closes it and a reload keeps it.
  const query = useSearchParams();
  const open = query.get("r");
  const added = useRef(false);
  const at = rows.findIndex((row) => row.id === open);
  const sources = rows.some((row) => row.from);

  useEffect(() => {
    const box = scroller.current!;
    const measure = () => {
      const left = box.scrollLeft > 2;
      const right = box.scrollLeft + box.clientWidth < box.scrollWidth - 2;
      setMore((was) => (was.left === left && was.right === right ? was : { left, right }));
      // It belongs under its heading, which has moved.
      document.querySelector<HTMLElement>(`.${styles.about}:popover-open`)?.hidePopover();
    };
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    watch.observe(box.firstElementChild!);
    box.addEventListener("scroll", measure, { passive: true });
    return () => {
      watch.disconnect();
      box.removeEventListener("scroll", measure);
    };
  }, []);

  const slide = (way: 1 | -1) => scroller.current?.scrollBy({ left: way * scroller.current.clientWidth * 0.6, behavior: "smooth" });
  function show(row: GridRow) {
    const next = new URLSearchParams(query);
    next.set("r", row.id);
    if (at < 0) added.current = true;
    history[at < 0 ? "pushState" : "replaceState"](null, "", `?${next}`);
    document.getElementById(`row-${row.id}`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  function close() {
    document.querySelector<HTMLElement>(`#row-${rows[at].id} a`)?.focus({ preventScroll: true });
    if (added.current) return history.back();
    const next = new URLSearchParams(query);
    next.delete("r");
    history.replaceState(null, "", `?${next}`);
  }

  return (
    <>
      <div className={styles.grid} data-left={more.left || undefined} data-right={more.right || undefined}>
        <div ref={scroller} className={styles.scroll} tabIndex={0} role="region" aria-label="Responses">
          <table>
            <thead>
              <tr>
                <th scope="col">{rows.some((row) => row.name) ? "Name" : rows.some((row) => row.email) ? "Email" : "Response"}</th>
                <th scope="col">Submitted</th>
                {sources && <th scope="col">Came from</th>}
                {columns.map(({ id, label, type }) => (
                  <th key={id} scope="col" data-type={type}>
                    <button type="button" popoverTarget={`about-${id}`} onClick={(e) => under(e.currentTarget, document.getElementById(`about-${id}`)!, 17)}>
                      <SilverIcon name={TYPE_ICONS[type]} size={16} />
                      {label}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  id={`row-${row.id}`}
                  data-open={row.id === open || undefined}
                  onClick={(e) => {
                    // Links and pictures open by themselves, and selected text is being copied.
                    if (!(e.target as HTMLElement).closest("a, button, dialog") && !getSelection()?.toString()) show(row);
                  }}
                >
                  <th scope="row">
                    <Link
                      href={row.href}
                      onNavigate={(e) => {
                        e.preventDefault();
                        show(row);
                      }}
                    >
                      <Avatar row={row} />
                      <b>{whoSent(row)}</b>
                      {row.sent && <em title={`${row.sent} from this email`}>×{row.sent}</em>}
                    </Link>
                  </th>
                  <td>
                    <LocalTime at={row.at} short />
                  </td>
                  {sources && <td>{row.from ?? "Direct"}</td>}
                  {columns.map((column) => (
                    <td key={column.id} data-type={column.type}>
                      <Brief formId={formId} column={column} answer={row.answers.find((a) => a.id === column.id)} sentAt={new Date(row.at)} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className={styles.slides} aria-hidden="true">
          <button type="button" tabIndex={-1} title="Back" disabled={!more.left} onClick={() => slide(-1)}>
            <ChevronLeft size={18} />
          </button>
          <button type="button" tabIndex={-1} title="More questions" disabled={!more.right} onClick={() => slide(1)}>
            <ChevronRight size={18} />
          </button>
        </div>
        {children && <footer>{children}</footer>}
      </div>
      {columns.map(({ id, label, help, href }) => (
        <div key={id} id={`about-${id}`} popover="auto" className={styles.about}>
          <p>{label}</p>
          {help && <p>{help}</p>}
          {href && (
            <Link href={href}>
              See all answers
              <ChevronRight size={16} aria-hidden="true" />
              <Going />
            </Link>
          )}
        </div>
      ))}
      {at >= 0 && (
        <Panel
          formId={formId}
          columns={columns}
          row={rows[at]}
          place={`${at + 1} of ${rows.length}`}
          back={at > 0 ? () => show(rows[at - 1]) : undefined}
          next={at < rows.length - 1 ? () => show(rows[at + 1]) : undefined}
          onClose={close}
        />
      )}
    </>
  );
}
