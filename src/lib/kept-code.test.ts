import assert from "node:assert/strict";
import { test } from "node:test";
import { CODE_DAYS, keepCode, keptCode } from "./kept-code";

function storage() {
  const items = new Map<string, string>();
  const store = { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value) };
  return { items, store: () => store };
}
const DAY = 86_400_000;

test("a code is kept for the form it was opened on", () => {
  const { store } = storage();
  keepCode("hack", "GDG-AB12", store, 1000);
  assert.equal(keptCode("hack", store, 1000 + DAY), "GDG-AB12");
  assert.equal(keptCode("other", store, 1000 + DAY), "");
});

test("the newest link wins", () => {
  const { store } = storage();
  keepCode("hack", "FIRST", store, 1000);
  keepCode("hack", "SECOND", store, 2000);
  assert.equal(keptCode("hack", store, 3000), "SECOND");
});

test("a code is forgotten after the last day", () => {
  const { store } = storage();
  keepCode("hack", "GDG-AB12", store, 0);
  assert.equal(keptCode("hack", store, CODE_DAYS * DAY - 1), "GDG-AB12");
  assert.equal(keptCode("hack", store, CODE_DAYS * DAY), "");
});

test("what can't be a code is ignored", () => {
  const { items, store } = storage();
  for (const value of ["", "nonsense", "{}", '{"code":"a b!","at":5}', '{"code":"GOOD","at":"5"}', '{"code":"GOOD","at":99999}']) {
    items.set("one-forms:ref:hack", value);
    assert.equal(keptCode("hack", store, 10), "", value);
  }
});

test("blocked storage means no code, not an error", () => {
  const blocked = () => {
    throw new Error("SecurityError");
  };
  keepCode("hack", "GDG-AB12", blocked);
  assert.equal(keptCode("hack", blocked), "");
});
