import assert from "node:assert/strict";
import { test } from "node:test";
import { retrying, withRetry } from "./retry";

const failing = (code: string, times: number) => {
  const state = { calls: 0 };
  const send = async () => {
    if (++state.calls <= times) throw Object.assign(new Error(code), { code });
    return "ok";
  };
  return { state, send };
};
const quick = [1, 1, 1];

test("reads survive a dropped connection", async () => {
  const { state, send } = failing("CONNECTION_CLOSED", 2);
  assert.equal(await withRetry("select 1", send, quick), "ok");
  assert.equal(state.calls, 3);
});

test("a write that may have happened is never repeated", async () => {
  const { state, send } = failing("CONNECTION_CLOSED", 1);
  await assert.rejects(withRetry("insert into t values (1)", send, quick));
  assert.equal(state.calls, 1);
});

test("a write that never reached the database is sent again", async () => {
  const { send } = failing("CONNECT_TIMEOUT", 1);
  assert.equal(await withRetry("insert into t values (1)", send, quick), "ok");
});

test("real query errors are not retried", async () => {
  const { state, send } = failing("42P01", 1);
  await assert.rejects(withRetry("select 1", send, quick));
  assert.equal(state.calls, 1);
});

test("the wrapped client works with and without values()", async () => {
  let calls = 0;
  const drop = () => (++calls % 2 ? Promise.reject(Object.assign(new Error(), { code: "ECONNRESET" })) : null);
  const client = retrying({
    name: "db",
    unsafe: () => ({
      then: (...h: Parameters<Promise<unknown>["then"]>) => (drop() ?? Promise.resolve(["row"])).then(...h),
      values: () => drop() ?? Promise.resolve([["value"]]),
    }),
  });
  assert.equal(client.name, "db");
  assert.deepEqual(await (client.unsafe as (q: string) => PromiseLike<unknown>)("select 1"), ["row"]);
  assert.deepEqual(await (client.unsafe as (q: string) => { values(): Promise<unknown> })("select 1").values(), [["value"]]);
});
