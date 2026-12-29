"use client";

import { useId, useRef, type ClipboardEvent, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { webUrl } from "@/lib/links";
import { relink, restyle, unstyle, type Change, type Look } from "@/lib/marks";
import { IconButton } from "./icon-button";

type Box = HTMLInputElement | HTMLTextAreaElement;

const ADDRESS = /^(?:https?:\/\/|www\.)\S*$/i;

/** Replaces part of a text box. Typed in rather than set, so Undo takes it back. */
function type(box: Box, { start, end, text, from, to }: Change) {
  box.focus();
  // Half a link is worse than none.
  if (box.maxLength > 0 && box.value.length - (end - start) + text.length > box.maxLength) return;
  if (text !== box.value.slice(start, end)) {
    box.setSelectionRange(start, end);
    if (!document.execCommand("insertText", false, text)) {
      box.setRangeText(text);
      box.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }
  box.setSelectionRange(from, to);
}

/** The box's text, where its selection starts and ends, and whether it can have lists and headings. */
function read(box: Box) {
  const start = box.selectionStart ?? box.value.length;
  return { value: box.value, start, end: box.selectionEnd ?? start, blocks: box.dataset.styled === "blocks" };
}

/** What is selected, without the spaces around it. */
function selected(box: Box) {
  const { value, start, end } = read(box);
  const words = value.slice(start, end);
  if (!words.trim()) return { start, end: start, words: "" };
  const from = start + words.length - words.trimStart().length;
  return { start: from, end: from + words.trim().length, words: words.trim() };
}

function mark(box: Box, look: Look) {
  const { value, start, end, blocks } = read(box);
  type(box, restyle(value, start, end, look, blocks));
}

function clear(box: Box) {
  const { value, start, end, blocks } = read(box);
  type(box, unstyle(value, start, end, blocks));
}

/** Starts each selected line with "- ", or takes that away when every line has it. */
function list(box: Box) {
  const { value } = box;
  const start = value.lastIndexOf("\n", (box.selectionStart ?? 0) - 1) + 1;
  const next = value.indexOf("\n", box.selectionEnd ?? start);
  const end = next < 0 ? value.length : next;
  const lines = value.slice(start, end).split("\n");
  const listed = lines.every((line) => !line.trim() || /^- /.test(line));
  const text = (listed && lines.some((line) => line.trim()) ? lines.map((line) => line.replace(/^- /, "")) : lines.map((line) => (line.trim() || lines.length === 1 ? `- ${line.replace(/^(?:[-*•]|\d{1,2}[.)]) +/, "")}` : line))).join("\n");
  type(box, { start, end, text, from: lines.length > 1 ? start : start + text.length, to: start + text.length });
}

/** Brackets in an address would end its link early. */
const inLink = (address: string) => address.replaceAll("(", "%28").replaceAll(")", "%29");

/** Makes what is selected a link, and selects the part still to be written: its address, or its words. In a link, takes the link away. */
function link(box: Box) {
  const { value, blocks, ...at } = read(box);
  const gone = relink(value, at.start, at.end, "", blocks);
  if (gone) return type(box, gone);
  const { start, end, words } = selected(box);
  if (/[[\]\n]/.test(words)) return;
  const known = ADDRESS.test(words) && words;
  const shown = known ? "words" : words || "words";
  const url = known ? inLink(known) : "https://";
  const [first, second] = [start + 1, start + shown.length + 3];
  // An address was selected, or nothing: its words come first.
  const [from, to] = known || !words ? [first, first + shown.length] : [second, second + url.length];
  type(box, { start, end, text: `[${shown}](${url})`, from, to });
}

/** Makes what is selected a link to an address that was copied. In a link, gives the link that address. */
function linkTo(box: Box, address: string) {
  const { value, blocks, ...at } = read(box);
  const changed = relink(value, at.start, at.end, inLink(address), blocks);
  if (changed) return type(box, changed);
  const { start, end, words } = selected(box);
  const text = `[${words}](${inLink(address)})`;
  type(box, { start, end, text, from: start + text.length, to: start + text.length });
}

const mac = () => /Mac|iP(?:hone|ad|od)/.test(navigator.platform);

const KEYS: Record<string, Look> = { b: "bold", i: "italic", u: "underline" };

/** For a text box whose words can have a style or a link: the usual keys, and an address pasted over words links them. */
export const styledBox = {
  "data-styled": "",
  onKeyDown(e: KeyboardEvent<Box>) {
    if (!(mac() ? e.metaKey : e.ctrlKey) || e.altKey || e.shiftKey) return;
    const box = e.currentTarget;
    const key = e.key.toLowerCase();
    // With nothing selected, K opens the search, as it does everywhere else.
    if (!KEYS[key] && !(key === "k" && selected(box).words)) return;
    e.preventDefault();
    e.stopPropagation();
    if (key === "k") link(box);
    else mark(box, KEYS[key]);
  },
  onPaste(e: ClipboardEvent<Box>) {
    const box = e.currentTarget;
    const { words } = selected(box);
    const pasted = e.clipboardData.getData("text").trim();
    if (!words || ADDRESS.test(words) || /[[\]\n]/.test(words) || !ADDRESS.test(pasted) || !webUrl(pasted)) return;
    e.preventDefault();
    linkTo(box, pasted);
  },
};
/** The same for a longer text, which can have lists and headings too. */
export const styledText = { ...styledBox, "data-styled": "blocks" };

/** Buttons for the text box in "within" that is being written in, or else its last one. "lists" is for longer texts, which can have them. */
export function TextTools({ within, lists = false }: { within: RefObject<HTMLElement | null>; lists?: boolean }) {
  const on = (change: (box: Box) => void) => ({
    // Keeps the cursor and what is selected in the box.
    onMouseDown: (e: { preventDefault: () => void }) => e.preventDefault(),
    onClick: () => {
      const boxes = [...(within.current?.querySelectorAll<Box>("[data-styled]") ?? [])];
      const box = boxes.find((b) => b === document.activeElement) ?? boxes.at(-1);
      if (box) change(box);
    },
  });
  return (
    // Lines the icons up with the text around them, not the circles behind them.
    <div role="group" aria-label="Text style" className="-mr-2.5 -ml-3 flex flex-none">
      <IconButton icon="bold" name="Bold" {...on((box) => mark(box, "bold"))} />
      <IconButton icon="italic" name="Italic" {...on((box) => mark(box, "italic"))} />
      <IconButton icon="underline" name="Underline" {...on((box) => mark(box, "underline"))} />
      <IconButton icon="link" name="Link" {...on(link)} />
      {lists && <IconButton icon="questions" name="List" {...on(list)} />}
      <IconButton icon="clear" name="Remove formatting" side="end" {...on(clear)} />
    </div>
  );
}

/** A labelled text box with the tools beside its label. */
export function StyledSetting({ label, lists, children }: { label: string; lists?: boolean; children: (id: string) => ReactNode }) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  return (
    <div ref={box}>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-x-2">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        <TextTools within={box} lists={lists} />
      </div>
      {children(id)}
    </div>
  );
}
