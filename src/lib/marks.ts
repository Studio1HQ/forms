import { eachPiece, type Run } from "./links";

/** A style that words can be given and lose again. */
export type Look = "bold" | "italic" | "underline";

/** Something to type into a text box: "text", in place of what is between "start" and "end". Then what is between "from" and "to" is selected. */
export type Change = { start: number; end: number; text: string; from: number; to: number };

type Style = Omit<Run, "text" | "href">;
/** One character that people will see, and its place in the line as typed. */
type Letter = Style & { char: string; at: number };
/** A line of text, of which the letters from "a" up to "b" are selected. "prefix" is what makes it a heading or part of a list. */
type Line = { prefix: string; text: string; letters: Letter[]; a: number; b: number };

const SIGNS = { bold: "**", underline: "__", italic: "*", code: "`" } as const;
const KINDS = ["bold", "underline", "italic", "named", "code"] as const;
type Kind = (typeof KINDS)[number];
const PLAIN: Style = { bold: undefined, underline: undefined, italic: undefined, named: undefined, code: undefined };

const PREFIX = /^(?: {0,3}(?:[-*•]|\d{1,2}[.)])|#{1,3}) +(?=\S)/;
const isSpace = ({ char }: Letter) => !char.trim();

function lettersOf(text: string) {
  const letters: Letter[] = [];
  eachPiece(text, (words, style, at) => {
    for (let i = 0; i < words.length; i++) letters.push({ ...style, char: words[i], at: at + i });
  });
  return letters;
}

/** The letters as someone would type them, with the marks of their styles. */
function typed(letters: Letter[]): string {
  const endOf = (kind: Kind, from: number) => {
    let end = from;
    while (letters[end]?.[kind] && letters[end][kind] === letters[from][kind]) end++;
    return end;
  };
  const atSpace = (i: number) => i === letters.length || isSpace(letters[i - 1]) || isSpace(letters[i]);
  let text = "";
  for (let i = 0; i < letters.length; ) {
    // The style that goes on longest goes around the others.
    const kind = KINDS.reduce((longest, next) => (endOf(next, i) > endOf(longest, i) ? next : longest));
    let end = endOf(kind, i);
    // If another one starts in it and goes on after it, one of the two is split: at a space, and never a link.
    for (let j = i + 1; j < end && kind !== "named"; j++) {
      const goesOn = (other: Kind) => letters[j][other] !== letters[j - 1][other] && endOf(other, j) > end;
      if (goesOn("named") || (atSpace(j) && !atSpace(end) && KINDS.some(goesOn))) end = j;
    }
    if (end === i) {
      text += letters[i++].char;
      continue;
    }
    const inside = typed(letters.slice(i, end).map((letter) => ({ ...letter, [kind]: undefined })));
    const { named } = letters[i];
    // "** words **" isn't bold, so spaces stay outside.
    text += inside.replace(/\S(?:.*\S)?/, (words) => (kind === "named" ? `[${words}](${named})` : SIGNS[kind] + words + SIGNS[kind]));
    i = end;
  }
  return text;
}

const same = (one: Letter[], two: Letter[]) =>
  one.length === two.length && one.every((letter, i) => letter.char === two[i].char && (isSpace(letter) || KINDS.every((kind) => letter[kind] === two[i][kind])));

/** The lines that what is selected runs over. */
function linesOf(value: string, start: number, end: number, blocks: boolean) {
  const from = start && value.lastIndexOf("\n", start - 1) + 1;
  const next = value.indexOf("\n", end);
  let at = from;
  const lines = value.slice(from, next < 0 ? value.length : next).split("\n").map((line): Line => {
    const prefix = (blocks && line.match(PREFIX)?.[0]) || "";
    const text = line.slice(prefix.length);
    const letters = lettersOf(text);
    const first = at + prefix.length;
    const upTo = (place: number) => letters.filter((letter) => first + letter.at < place).length;
    let [a, b] = [upTo(start), upTo(end)];
    while (a < b && isSpace(letters[a])) a++;
    while (a < b && isSpace(letters[b - 1])) b--;
    at += line.length + 1;
    return { prefix, text, letters, a, b };
  });
  return { from, to: at - 1, lines };
}

/**
 * Gives the selected letters of a line a style. Only bold can start or stop inside a word: others take in the whole word.
 * Where marks don't work, such as in an address, the style takes in all up to the spaces.
 */
function restyled({ prefix, text, letters, a, b }: Line, style: Style): Line {
  const wholeWords = "italic" in style || "underline" in style;
  for (const joined of wholeWords ? [/\w/, /\S/] : [/^$/, /\w/, /\S/]) {
    const isOne = (left: Letter, right: Letter) => (left.code && right.code) || (joined.test(left.char) && joined.test(right.char));
    let [from, to] = [a, b];
    while (from > 0 && isOne(letters[from - 1], letters[from])) from--;
    while (to < letters.length && isOne(letters[to - 1], letters[to])) to++;
    const wanted = letters.map((letter, i) => (i >= from && i < to ? { ...letter, ...style } : letter));
    const result = typed(wanted);
    const read = lettersOf(result);
    if (same(read, wanted)) return { prefix, text: result, letters: read, a: from, b: to };
  }
  return { prefix, text, letters, a, b };
}

/** Puts changed lines back in the text. Their letters are selected again, or the cursor is where it was among them. */
function change({ from, to }: { from: number; to: number }, lines: Line[], cursor?: number): Change {
  let at = from;
  const places = lines.flatMap(({ prefix, text, letters, a, b }) => {
    const first = at + prefix.length;
    at = first + text.length + 1;
    if (a === b) return [];
    return cursor === undefined ? [first + letters[a].at, first + letters[b - 1].at + 1] : [first + (letters[cursor]?.at ?? text.length)];
  });
  return { start: from, end: to, text: lines.map(({ prefix, text }) => prefix + text).join("\n"), from: places[0] ?? to, to: places.at(-1) ?? to };
}

const inWord = (value: string, at: number) => /[\p{L}\p{M}\p{N}]{2}/u.test(value.slice(Math.max(0, at - 1), at + 1));

/**
 * Gives the selected words a style, or takes it away when all of them have it. A style doesn't run over lines, so each line gets its own.
 * With nothing selected it is for the word the cursor is in, or else for what is typed next.
 * "blocks" is for a text with lists and headings, whose marks stay outside the style.
 */
export function restyle(value: string, start: number, end: number, look: Look, blocks = false): Change {
  let cursor: number | undefined;
  if (start === end) {
    const { lines } = linesOf(value, start, end, blocks);
    const { letters, a } = lines[0];
    if (!inWord(value, start)) return typeNext(value, start, look, Boolean(letters[a - 1]?.[look]));
    cursor = a;
    while (inWord(value, start)) start--;
    while (inWord(value, end)) end++;
  }
  const { lines, ...place } = linesOf(value, start, end, blocks);
  const has = lines.every(({ letters, a, b }) => letters.slice(a, b).every((letter) => letter[look] || isSpace(letter)));
  return change(place, lines.map((line) => (line.a < line.b ? restyled(line, { [look]: has ? undefined : true }) : line)), cursor);
}

/** Starts a style at the cursor. Pressed again, it is taken back, or what is typed next goes behind it. */
function typeNext(value: string, at: number, look: Look, styled: boolean): Change {
  const sign = SIGNS[look];
  const size = sign.length;
  const here = { start: at, end: at, text: "", from: at + size, to: at + size };
  if (styled && value.startsWith(sign, at)) return here;
  let count = 0;
  while (value[at - count - 1] === sign[0] && value[at + count] === sign[0]) count++;
  if (look === "italic" ? count % 2 : count >= 2) return { start: at - size, end: at + size, text: "", from: at - size, to: at - size };
  return { ...here, text: sign + sign };
}

/** Leaves only the words of what is selected, or of the whole text when nothing is. Lists stay lists. */
export function unstyle(value: string, start: number, end: number, blocks = false): Change {
  const all = start === end;
  const { lines, ...place } = all ? linesOf(value, 0, value.length, blocks) : linesOf(value, start, end, blocks);
  const plain = lines.map((line) => (line.a < line.b ? restyled({ ...line, prefix: line.prefix.startsWith("#") ? "" : line.prefix }, PLAIN) : line));
  const made = change(place, plain);
  return all ? { ...made, from: made.text.length, to: made.text.length } : made;
}

/** Gives the link that the cursor or the selected words are in another address, or takes it away when there is none. Null when they aren't in a link. */
export function relink(value: string, start: number, end: number, address: string, blocks = false): Change | null {
  const { lines, ...place } = linesOf(value, start, end, blocks);
  const [{ prefix, letters, a, b }] = lines;
  // The cursor can also be behind the last word, or in the address.
  let from = letters[a]?.named ? a : a - 1;
  let to = from;
  const named = letters[from]?.named;
  if (!named || lines.length > 1) return null;
  while (letters[from - 1]?.named === named) from--;
  while (letters[to]?.named === named) to++;
  const first = place.from + prefix.length;
  const opens = value.lastIndexOf("[", first + letters[from].at);
  const closes = value.indexOf(`](${named})`, first + letters[to - 1].at) + named.length + 3;
  if (b > to || (start === end && (start <= opens || start >= closes))) return null;
  return change(place, [restyled({ ...lines[0], a: from, b: to }, { named: address || undefined })]);
}
