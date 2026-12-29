import assert from "node:assert/strict";
import { test } from "node:test";
import { eachPiece } from "./links";
import { relink, restyle, unstyle, type Change, type Look } from "./marks";

/** Does something to a text in which ‹ and › stand around what is selected, or ¦ at the cursor. Shows the result the same way. */
function after(shown: string, act: (value: string, start: number, end: number) => Change | null) {
  const cursor = shown.indexOf("¦");
  const [start, end] = cursor < 0 ? [shown.indexOf("‹"), shown.indexOf("›") - 1] : [cursor, cursor];
  const value = shown.replace(/[‹›¦]/g, "");
  const made = act(value, start, end);
  if (!made) return null;
  const text = value.slice(0, made.start) + made.text + value.slice(made.end);
  const [before, inside, behind] = [text.slice(0, made.from), text.slice(made.from, made.to), text.slice(made.to)];
  return inside ? `${before}‹${inside}›${behind}` : `${before}¦${behind}`;
}
const press = (shown: string, look: Look, blocks = false) => after(shown, (...at) => restyle(...at, look, blocks));
const clear = (shown: string, blocks = false) => after(shown, (...at) => unstyle(...at, blocks));

test("a style goes on the selected words, and off again", () => {
  for (const [look, sign] of [["bold", "**"], ["italic", "*"], ["underline", "__"]] as const) {
    assert.equal(press("Read ‹the rules› now", look), `Read ${sign}‹the rules›${sign} now`);
    assert.equal(press(`Read ${sign}‹the rules›${sign} now`, look), "Read ‹the rules› now");
    // Marks and spaces that were selected along with the words make no difference.
    assert.equal(press(`Read‹ ${sign}the rules${sign} ›now`, look), "Read ‹the rules› now");
    assert.equal(press("Read‹ the rules ›now", look), `Read ${sign}‹the rules›${sign} now`);
    assert.equal(press("(‹rules›), if any", look), `(${sign}‹rules›${sign}), if any`);
  }
  // One over another, in any order.
  assert.equal(press("**‹words›**", "underline"), "**__‹words›__**");
  assert.equal(press("**__‹words›__**", "bold"), "__‹words›__");
  assert.equal(press("***‹words›***", "bold"), "*‹words›*");
  assert.equal(press("***‹words›***", "italic"), "**‹words›**");
  // Words that partly have it all get it, and part of a styled text can lose it.
  assert.equal(press("‹one **two** three›", "bold"), "**‹one two three›**");
  assert.equal(press("**one ‹two› three**", "bold"), "**one** ‹two› **three**");
  assert.equal(press("__one ‹two__ three›", "underline"), "__one ‹two three›__");
  // Bold words at the end of an italic sentence.
  assert.equal(press("‹Read the **rules**›", "italic"), "*‹Read the **rules›***");
  assert.equal(press("*Bring your ‹laptop›, please*", "bold"), "*Bring your **‹laptop›**, please*");
  // Two that overlap are split at a space.
  assert.equal(press("*Bring your ‹laptop*, and› charger", "bold"), "*Bring your* ***‹laptop*, and›** charger");
  assert.equal(press("‹Bring your *laptop›, please*", "bold"), "**‹Bring your** ***laptop›**, please*");
  // Links and codes stay whole.
  assert.equal(press("‹See [our› rules](a.com)", "bold"), "**‹See** [**our›** rules](a.com)");
  assert.equal(press("See ‹[our rules](a.com/x) and `CODE-1`›", "bold"), "See **[‹our rules](a.com/x) and `CODE-1›`**");
  assert.equal(press("[our ‹rules›](a.com)", "underline"), "[our __‹rules›__](a.com)");
  assert.equal(press("Use `CO‹DE›` now", "bold"), "Use **`‹CODE›`** now");
});

test("where a style can't stop, it takes in the whole word", () => {
  assert.equal(press("in‹form›ation", "bold"), "in**‹form›**ation");
  assert.equal(press("in‹form›ation is", "italic"), "*‹information›* is");
  assert.equal(press("in‹form›ation is", "underline"), "__‹information›__ is");
  assert.equal(press("well-‹known› name", "underline"), "well-__‹known›__ name");
  assert.equal(press("‹well-›known name", "underline"), "__‹well-known›__ name");
  assert.equal(press("*in‹form›ation* is", "italic"), "‹information› is");
  assert.equal(press("Go to https://a.com/‹x›y now", "bold"), "Go to **‹https://a.com/xy›** now");
});

test("each line gets its own style, after what makes it a list or a heading", () => {
  assert.equal(press("‹One\ntwo›", "bold"), "**‹One**\n**two›**");
  assert.equal(press("**‹One**\n**two›**", "bold"), "‹One\ntwo›");
  assert.equal(press("**‹One**\ntwo›", "bold"), "**‹One**\n**two›**");
  assert.equal(press("‹## Bring\n- a pen\n\n2. *food*›", "bold", true), "## **‹Bring**\n- **a pen**\n\n2. ***food›***");
  // A question can start like a list, and is none.
  assert.equal(press("‹1. Your name›", "bold"), "**‹1. Your name›**");
});

test("with nothing selected, a style is for the word at the cursor or for what comes next", () => {
  assert.equal(press("the ru¦les", "bold"), "the **ru¦les**");
  assert.equal(press("the **ru¦les** now", "bold"), "the ru¦les now");
  assert.equal(press("die Übe¦rsicht", "underline"), "die __Übe¦rsicht__");
  assert.equal(press("the ¦", "bold"), "the **¦**");
  assert.equal(press("¦", "underline"), "__¦__");
  assert.equal(press("**¦**", "italic"), "***¦***");
  // Pressed twice, nothing is left of it. After some words, the next ones are without it.
  assert.equal(press("**¦**", "bold"), "¦");
  assert.equal(press("***¦***", "italic"), "**¦**");
  assert.equal(press("the __¦__", "underline"), "the ¦");
  assert.equal(press("the **rules¦**", "bold"), "the **rules**¦");
  assert.equal(press("the *rules¦*", "italic"), "the *rules*¦");
});

test("removing formatting leaves the words", () => {
  assert.equal(clear("‹**a** [b](https://b.com) `c` __d__ *e*› **f**"), "‹a b c d e› **f**");
  assert.equal(clear("**one ‹two› three**"), "**one** ‹two› **three**");
  assert.equal(clear("[our ‹rules›](https://a.com)"), "[our](https://a.com) ‹rules›");
  // Nothing selected means all of it. Lists stay lists, and headings become text.
  assert.equal(clear("## **Hi**\n- *a* ¦\n- [b](https://b.com)\n\n__End__", true), "Hi\n- a \n- b\n\nEnd¦");
  assert.equal(clear("¦# of **guests**"), "# of guests¦");
  assert.equal(clear("Nothing ¦here"), "Nothing here¦");
});

test("a link can get another address, or go", () => {
  const link = (shown: string, address: string) => after(shown, (...at) => relink(...at, address));
  for (const shown of ["See [our ‹rules›](https://a.com).", "See [our ru¦les](https://a.com).", "See [our rules¦](https://a.com).", "See [our rules](https://¦a.com)."]) {
    assert.equal(link(shown, ""), "See ‹our rules›.", shown);
    assert.equal(link(shown, "https://b.com"), "See [‹our rules›](https://b.com).", shown);
  }
  assert.equal(link("**[‹our *rules*›](https://a.com)**", ""), "**‹our *rules›***");
  // Not in a link, or not only.
  for (const shown of ["¦[a](https://a.com)", "[a](https://a.com)¦", "‹see [a](https://a.com)›", "‹[a](https://a.com) and›", "a¦b", "¦"]) assert.equal(link(shown, ""), null, shown);
});

test("however styles are put on and taken off, the words stay and look as asked", () => {
  // The same "random" numbers every time.
  let seed = 7;
  const random = (below: number) => (seed = (seed * 48271) % 2147483647) % below;
  const some = () => Array.from({ length: 4 + random(12) }, () => "abcd  -.,()é"[random(12)]).join("");
  const lettersOf = (text: string) => {
    const letters: { char: string; at: number; [look: string]: unknown }[] = [];
    eachPiece(text, (words, style, at) => words.split("").forEach((char, i) => letters.push({ ...style, char, at: at + i })));
    return letters;
  };
  const count = { all: 0, unchanged: 0 };
  for (let round = 0; round < 600; round++) {
    let text = some() + [" [our page](https://a.com/x_y) ", " `CODE_1` ", "", ""][random(4)] + some();
    const words = lettersOf(text).map(({ char }) => char).join("");
    for (let step = 0; step < 6; step++) {
      const [start, end] = [random(text.length + 1), random(text.length + 1)].sort((a, b) => a - b);
      const before = lettersOf(text).filter(({ at, char }) => at >= start && at < end && char.trim());
      if (!before.length) continue;
      const look = (["bold", "italic", "underline"] as const)[random(3)];
      const plain = !random(6);
      const made = plain ? unstyle(text, start, end) : restyle(text, start, end, look);
      const said = `${JSON.stringify(text)} ${start}-${end} ${plain ? "plain" : look}`;
      const old = text;
      text = text.slice(0, made.start) + made.text + text.slice(made.end);
      const wanted = !plain && !before.every((letter) => letter[look]);
      count.all++;
      // Where marks of several styles would touch in the middle of words, it is left as it was, never broken.
      if (text === old && before.some((letter) => Boolean(letter[look]) !== wanted)) {
        count.unchanged++;
        continue;
      }
      assert.equal(lettersOf(text).map(({ char }) => char).join(""), words, said);
      const picked = lettersOf(text).filter(({ at, char }) => at >= made.from && at < made.to && char.trim());
      assert.ok(picked.length >= before.length, said);
      for (const letter of picked) assert.equal(Boolean(letter[look]), wanted, `${said} -> ${JSON.stringify(text)}`);
    }
  }
  assert.ok(count.all > 2000 && count.unchanged < count.all / 100, JSON.stringify(count));
});
