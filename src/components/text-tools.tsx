"use client";

import { useId, useRef, type ClipboardEvent, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { webUrl } from "@/lib/links";
import { IconButton } from "./icon-button";

type Box = HTMLInputElement | HTMLTextAreaElement;

const ADDRESS = /^(?:https?:\/\/|www\.)\S*$/i;

/** Replaces part of a text box, then selects from "from" to "to". Typed in rather than set, so Undo takes it back. */
function type(box: Box, start: number, end: number, text: string, from: number, to: number) {
  // Half a link is worse than none.
  if (box.maxLength > 0 && box.value.length - (end - start) + text.length > box.maxLength) return;
  box.focus();
  box.setSelectionRange(start, end);
  if (!document.execCommand("insertText", false, text)) {
    box.setRangeText(text);
    box.dispatchEvent(new Event("input", { bubbles: true }));
  }
  box.setSelectionRange(from, to);
}

/** What is selected, without the spaces around it: "** words **" wouldn't be bold. */
function selected(box: Box) {
  const start = box.selectionStart ?? box.value.length;
  const end = box.selectionEnd ?? start;
  const words = box.value.slice(start, end);
  if (!words.trim()) return { start, end: start, words: "" };
  const from = start + words.length - words.trimStart().length;
  return { start: from, end: from + words.trim().length, words: words.trim() };
}

/** Puts "**" or "*" around what is selected, or takes it away again. A style doesn't run over lines, so each line gets its own. */
function mark(box: Box, sign: "**" | "*") {
  let { start, end } = selected(box);
  const { value } = box;
  // Stars that were selected along with the words count as around them.
  while (end - start > 2 && value[start] === "*" && value[end - 1] === "*") {
    start++;
    end--;
  }
  const words = value.slice(start, end);
  const around = Math.min(value.slice(0, start).match(/\**$/)![0].length, value.slice(end).match(/^\**/)![0].length);
  const n = sign.length;
  if (words && (n === 1 ? around % 2 === 1 : around >= 2)) return type(box, start - n, end + n, words, start - n, end - n);
  if (words.includes("\n")) {
    const lines = words.split("\n").map((line) => (line.trim() ? line.replace(/^(\s*)(.*?)(\s*)$/, `$1${sign}$2${sign}$3`) : line)).join("\n");
    return type(box, start, end, lines, start, start + lines.length);
  }
  type(box, start, end, sign + words + sign, start + n, end + n);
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
  type(box, start, end, text, lines.length > 1 ? start : start + text.length, start + text.length);
}

/** Makes what is selected a link, and selects the part still to be written: its address, or its words. */
function link(box: Box, address = "") {
  const { start, end, words } = selected(box);
  if (/[[\]\n]/.test(words)) return;
  const known = address || (ADDRESS.test(words) ? words : "");
  const shown = (words !== known && words) || "words";
  // Brackets in an address would end the link early.
  const url = (known || "https://").replaceAll("(", "%28").replaceAll(")", "%29");
  const text = `[${shown}](${url})`;
  const at = start + shown.length + 3;
  if (shown === "words" && words !== "words") type(box, start, end, text, start + 1, start + 1 + shown.length);
  else if (known) type(box, start, end, text, start + text.length, start + text.length);
  else type(box, start, end, text, at, at + url.length);
}

const mac = () => /Mac|iP(?:hone|ad|od)/.test(navigator.platform);

/** For a text box whose words can be bold, italic or a link: the usual keys, and an address pasted over words links them. */
export const styledBox = {
  "data-styled": "",
  onKeyDown(e: KeyboardEvent<Box>) {
    if (!(mac() ? e.metaKey : e.ctrlKey) || e.altKey || e.shiftKey) return;
    const box = e.currentTarget;
    const key = e.key.toLowerCase();
    // With nothing selected, K opens the search, as it does everywhere else.
    if (key !== "b" && key !== "i" && !(key === "k" && selected(box).words)) return;
    e.preventDefault();
    e.stopPropagation();
    if (key === "k") link(box);
    else mark(box, key === "b" ? "**" : "*");
  },
  onPaste(e: ClipboardEvent<Box>) {
    const box = e.currentTarget;
    const { words } = selected(box);
    const pasted = e.clipboardData.getData("text").trim();
    if (!words || ADDRESS.test(words) || /[[\]\n]/.test(words) || !ADDRESS.test(pasted) || !webUrl(pasted)) return;
    e.preventDefault();
    link(box, pasted);
  },
};

/** Bold, italic and link, for the text box in "within" that is being written in, or else its last one. "lists" is for longer texts, which can have them. */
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
    <div role="group" aria-label="Text style" className="flex flex-none">
      <IconButton icon="bold" name="Bold" {...on((box) => mark(box, "**"))} />
      <IconButton icon="italic" name="Italic" {...on((box) => mark(box, "*"))} />
      <IconButton icon="link" name="Link" {...on((box) => link(box))} />
      {lists && <IconButton icon="questions" name="List" {...on(list)} />}
    </div>
  );
}

/** A labelled text box with the tools beside its label. */
export function StyledSetting({ label, lists, children }: { label: string; lists?: boolean; children: (id: string) => ReactNode }) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  return (
    <div ref={box}>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        <TextTools within={box} lists={lists} />
      </div>
      {children(id)}
    </div>
  );
}
