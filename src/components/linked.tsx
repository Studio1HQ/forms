import type { ReactNode } from "react";
import { blocksOf, linkParts, styledRuns } from "@/lib/links";
import { CopyCode } from "./copy-code";

const link = { target: "_blank", rel: "noopener noreferrer" };

/** An answer or an option, exactly as written, whose web addresses can be pressed. They open in a new tab, so nothing typed into a form is lost. */
export function Linked({ text }: { text: string }) {
  return linkParts(text).map((part, i) =>
    part.href ? (
      <a key={i} href={part.href} {...link} className="font-bold wrap-anywhere underline-offset-4 hover:underline">
        {part.text}
      </a>
    ) : (
      part.text
    ),
  );
}

/** What the owner of a form wrote: bold, italic, underlined, codes and links. "still" shows links without opening them, for text inside a button. "copy" gives codes a button that copies them. */
export function Styled({ text, still = false, copy = false }: { text: string; still?: boolean; copy?: boolean }) {
  return styledRuns(text).map((run, i) => {
    if (run.code && copy && !run.href) return <CopyCode key={i} text={run.text} />;
    let shown: ReactNode = run.code ? <code className="font-mono">{run.text}</code> : run.text;
    if (run.italic) shown = <em>{shown}</em>;
    if (run.bold) shown = <strong className="font-semibold">{shown}</strong>;
    // The words of a link are underlined already.
    if (run.underline && !run.named) shown = <u className="underline-offset-4">{shown}</u>;
    if (!run.href) return <span key={i}>{shown}</span>;
    // An address looks like a link by itself. Words don't, so they are underlined.
    const look = `wrap-anywhere underline-offset-4 ${run.named ? "underline" : "font-bold hover:underline"}`;
    if (still) return <span key={i} className={look}>{shown}</span>;
    return (
      <a key={i} href={run.href} {...link} className={look}>
        {shown}
      </a>
    );
  });
}

/** A longer text its owner wrote: paragraphs, lists and headings, each with its styles and links. Codes in it can be copied. */
export function Prose({ text }: { text: string }) {
  return blocksOf(text).map((block, i) => {
    if (block.kind === "heading") {
      return (
        <h3 key={i} className="font-semibold text-(--ink)">
          <Styled text={block.text} />
        </h3>
      );
    }
    if (block.kind === "text") {
      return (
        <p key={i} className="whitespace-pre-line">
          <Styled text={block.text} copy />
        </p>
      );
    }
    const List = block.start === undefined ? "ul" : "ol";
    return (
      <List key={i} start={block.start} className={`space-y-1 pl-5 text-left ${block.start === undefined ? "list-disc" : "list-decimal"}`}>
        {block.items.map((item, n) => (
          <li key={n}>
            <Styled text={item} copy />
          </li>
        ))}
      </List>
    );
  });
}
