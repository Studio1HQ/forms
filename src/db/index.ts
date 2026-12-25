import "server-only";
import "@/lib/dns-fallback";
import path from "node:path";
import { mkdirSync, readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { retrying } from "@/lib/retry";
import * as schema from "./schema";

type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const store = globalThis as unknown as { __db?: Promise<Db>; __url?: string; __migrated?: { journal: string; done: Promise<void> } };
const migrationsFolder = path.join(process.cwd(), "drizzle");

/** True inside a Cloudflare Worker, false in Node ("next dev", "next start", Vercel). */
export const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

async function connect(url = process.env.DATABASE_URL): Promise<Db> {
  if (url) {
    const [{ drizzle }, { default: postgres }] = await Promise.all([
      import("drizzle-orm/postgres-js"),
      import("postgres"),
    ]);
    // prepare: false keeps this compatible with transaction poolers (Neon, Supabase, PgBouncer).
    return drizzle(retrying(postgres(url, { prepare: false, max: 5, connect_timeout: 8, idle_timeout: 30 })), { schema }) as unknown as Db;
  }

  if (process.env.VERCEL || onWorkers) {
    throw new Error("DATABASE_URL is required when deployed: the embedded database does not persist there.");
  }

  // No DATABASE_URL: run Postgres in-process, saved to ./.data.
  const [{ PGlite }, { drizzle }] = await Promise.all([
    import("@electric-sql/pglite"),
    import("drizzle-orm/pglite"),
  ]);
  const dir = process.env.LOCAL_DATA_DIR || path.join(process.cwd(), ".data", "postgres");
  mkdirSync(dir, { recursive: true });
  return drizzle(new PGlite(dir), { schema }) as unknown as Db;
}

/** Applies new migrations to the embedded database, also when they appear while "next dev" is running. */
function migrateEmbedded(db: Db): Promise<void> {
  const journal = readFileSync(path.join(migrationsFolder, "meta", "_journal.json"), "utf8");
  if (store.__migrated?.journal !== journal) {
    const done = import("drizzle-orm/pglite/migrator").then(({ migrate }) =>
      migrate(db as unknown as Parameters<typeof migrate>[0], { migrationsFolder }),
    );
    done.catch(() => (store.__migrated = undefined));
    store.__migrated = { journal, done };
  }
  return store.__migrated.done;
}

let ready: Promise<Db> | undefined;
let lastContact = 0;
let waking: Promise<void> | undefined;

/** Neon sleeps when idle and drops old connections. After a quiet spell, reconnect before the real query runs. */
async function wake(db: Db) {
  for (let attempt = 1; ; attempt++) {
    try {
      await db.execute(sql`select 1`);
      lastContact = Date.now();
      return;
    } catch (error) {
      if (attempt === 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 400));
    }
  }
}

/**
 * On Cloudflare a connection belongs to the request that opened it, and using it from another request fails.
 * So each request gets its own, through Hyperdrive, which keeps the real connections to Postgres open.
 */
const perRequest = new WeakMap<object, Promise<Db>>();

async function openForRequest(): Promise<Db> {
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const { env, ctx } = getCloudflareContext() as unknown as { env: { HYPERDRIVE?: { connectionString: string } }; ctx: object };
  let db = perRequest.get(ctx);
  if (!db) {
    db = connect(env.HYPERDRIVE?.connectionString ?? process.env.DATABASE_URL);
    perRequest.set(ctx, db);
    db.catch(() => perRequest.delete(ctx));
  }
  return db;
}

export async function getDb(): Promise<Db> {
  if (onWorkers) return openForRequest();
  const db = await open();
  if (process.env.DATABASE_URL && Date.now() - lastContact > 20_000) {
    waking ??= wake(db).finally(() => (waking = undefined));
    await waking;
  }
  return db;
}

function open(): Promise<Db> {
  ready ??= (async () => {
    // Follow a changed DATABASE_URL while "next dev" is running.
    if (store.__url !== process.env.DATABASE_URL) store.__db = undefined;
    store.__url = process.env.DATABASE_URL;
    store.__db ??= connect().catch((error) => {
      store.__db = undefined;
      throw error;
    });
    const db = await store.__db;
    if (!process.env.DATABASE_URL) await migrateEmbedded(db);
    return db;
  })().catch((error) => {
    ready = undefined;
    throw error;
  });
  return ready;
}

export { schema };
