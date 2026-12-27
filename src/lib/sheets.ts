import { displayAnswer, type StoredAnswer } from "./form";

/** The Google account that writes to people's spreadsheets. They share theirs with its address. */
export type SheetsAccount = { email: string; key: string };

export type SheetRow = { at: Date; community: string | null; answers: StoredAnswer[] };
export type SheetColumn = { id: string; label: string };

/** What went wrong, in words for the form's people. */
export class SheetsError extends Error {}

/** The id in a link to a Google spreadsheet, or "". */
export function spreadsheetId(input: string): string {
  const text = input.trim();
  return text.match(/^(?:https:\/\/)?docs\.google\.com\/spreadsheets\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]{20,100})(?:[/?#]|$)/)?.[1] ?? "";
}

export const spreadsheetLink = (id: string, tab: number | null) => `https://docs.google.com/spreadsheets/d/${id}/edit${tab === null ? "" : `#gid=${tab}`}`;

/** A name for a new tab: the form's, without what spreadsheet apps don't allow, and none of those already there. */
export function tabName(title: string, taken: string[]): string {
  const base = title.replace(/[[\]*?:/\\'\p{C}]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80).trim() || "Responses";
  // Google doesn't tell "Form" from "FORM".
  const used = new Set(taken.map((name) => name.toLowerCase()));
  let name = base;
  for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base} (${n})`;
  return name;
}

const FIRST = ["Submitted at (UTC)", "Came from"];
/** Google counts days from 30 December 1899. */
const serial = (date: Date) => date.getTime() / 86_400_000 + 25_569;

/** The most Google takes in one cell. One answer that is too long would hold up all the others. */
const MOST_CELL = 50_000;
/** Written as text, never as a formula, whatever it starts with. */
const text = (value: string) => ({ userEnteredValue: { stringValue: value.slice(0, MOST_CELL) } });
const heading = (value: string) => ({ ...text(value), userEnteredFormat: { textFormat: { bold: true } } });

/** One response as cells, in the order of the columns. "uploads" is what a file's link starts with. */
export function rowCells({ at, community, answers }: SheetRow, columns: string[], uploads: string) {
  return [
    { userEnteredValue: { numberValue: serial(at) }, userEnteredFormat: { numberFormat: { type: "DATE_TIME", pattern: "yyyy-mm-dd hh:mm" } } },
    text(community ?? "Direct"),
    ...columns.map((id) => {
      const answer = answers.find((a) => a.id === id);
      const shown = displayAnswer(answer?.value);
      if (!answer || !shown) return {};
      if (answer.type === "upload") return text(`${uploads}${shown}`);
      // Numbers stay numbers, so the sheet can add them up.
      if (["number", "scale", "rating"].includes(answer.type) && Number.isFinite(Number(shown))) return { userEnteredValue: { numberValue: Number(shown) } };
      return text(shown);
    }),
  ];
}

/** Everything about a cell that rows and headings set. */
const FIELDS = "userEnteredValue,userEnteredFormat.numberFormat,userEnteredFormat.textFormat.bold";

/** Puts the names of the columns that come after the first "from" questions into the first row. */
const headings = (tab: number, columns: SheetColumn[], from: number) => ({
  updateCells: { start: { sheetId: tab, rowIndex: 0, columnIndex: FIRST.length + from }, rows: [{ values: columns.map(({ label }) => heading(label)) }], fields: FIELDS },
});

const base64url = (data: string | ArrayBuffer) => Buffer.from(data as string).toString("base64url");

/** Signs who we are, the way Google asks for it: https://developers.google.com/identity/protocols/oauth2/service-account */
async function assertion({ email, key }: SheetsAccount, now: number): Promise<string> {
  const der = Buffer.from(key.replace(/\\n/g, "\n").replace(/-----[A-Z ]+-----|\s|"/g, ""), "base64");
  const signer = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const at = Math.floor(now / 1000);
  const claims = { iss: email, scope: "https://www.googleapis.com/auth/spreadsheets", aud: TOKEN, iat: at, exp: at + 3600 };
  const signed = `${base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${base64url(JSON.stringify(claims))}`;
  return `${signed}.${base64url(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", signer, Buffer.from(signed)))}`;
}

const TOKEN = "https://oauth2.googleapis.com/token";
const API = "https://sheets.googleapis.com/v4/spreadsheets";
/** A token works for an hour, so it is used again until shortly before that. */
let kept: { email: string; token: string; until: number } | undefined;

const OURS = "One Forms can't reach Google Sheets right now. Try again later.";
const BUSY = "Google Sheets didn't answer. Try again in a minute.";

type Options = { fetcher?: typeof fetch; waits?: number[]; /** No new try starts after this time. */ until?: number };
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Talks to Google as One Forms' own account. Only what Google surely didn't do is tried again here: when the answer
 * got lost, the rows may be there already.
 */
export function sheetsClient(account: SheetsAccount, { fetcher = fetch, waits = [1000, 3000], until = Infinity }: Options = {}) {
  async function call(url: string, init: RequestInit, most = 12_000): Promise<{ status: number; data: Record<string, unknown> }> {
    for (let attempt = 0; ; attempt++) {
      const res = await fetcher(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(most) }).catch((error) => {
        console.error(`Google Sheets didn't answer: ${error instanceof Error ? error.message : error}`);
        throw new SheetsError(BUSY);
      });
      const data = ((await res.json().catch(() => null)) ?? {}) as Record<string, unknown>;
      const wait = waits[attempt];
      if ((res.status !== 429 && res.status !== 503) || wait === undefined || Date.now() + wait > until) return { status: res.status, data };
      await pause(wait);
    }
  }

  async function token(): Promise<string> {
    if (kept?.email === account.email && kept.until > Date.now()) return kept.token;
    const signed = await assertion(account, Date.now()).catch((error) => {
      console.error(`GOOGLE_SHEETS_KEY can't be read: ${error instanceof Error ? error.message : error}`);
      throw new SheetsError(OURS);
    });
    const body = new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: signed }).toString();
    const { status, data } = await call(TOKEN, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body }, 5000);
    if (status !== 200 || typeof data.access_token !== "string") {
      console.error(`Google refused One Forms' account: ${status} ${data.error ?? ""} ${data.error_description ?? ""}`);
      throw new SheetsError(OURS);
    }
    kept = { email: account.email, token: data.access_token, until: Date.now() + (Number(data.expires_in) || 3600) * 1000 - 120_000 };
    return kept.token;
  }

  async function google<T>(path: string, body?: object): Promise<T> {
    const { status, data } = await call(`${API}/${path}`, {
      method: body ? "POST" : "GET",
      headers: { authorization: `Bearer ${await token()}`, ...(body && { "content-type": "application/json" }) },
      body: body && JSON.stringify(body),
    });
    if (status === 200) return data as T;
    const error = (data.error ?? {}) as { status?: string; message?: string };
    const message = error.message ?? "";
    console.error(`Google Sheets answered ${status} ${error.status ?? ""}: ${message.slice(0, 300)}`);
    if (status === 401) kept = undefined;
    if (status === 401 || (status === 403 && /has not been used|is disabled/i.test(message))) throw new SheetsError(OURS);
    if (status === 403) throw new SheetsError(`One Forms can't write to this spreadsheet. Share it with ${account.email} as an Editor.`);
    if (status === 404) throw new SheetsError("This spreadsheet doesn't exist any more. Check the link.");
    if (status === 400 && /no grid with id/i.test(message)) throw new SheetsError("The tab with the responses was deleted. Disconnect the spreadsheet, then connect it again.");
    if (status === 400 && /not supported for this document/i.test(message)) throw new SheetsError("This is an Excel file. Open it in Google Sheets, choose File, then Save as Google Sheets, and use the link of the copy.");
    if (status === 400 && /protected/i.test(message)) throw new SheetsError(`Part of the tab is protected. Let ${account.email} edit it.`);
    if (status === 400 && /above the limit|exceeds? .*limit/i.test(message)) throw new SheetsError("The spreadsheet is full. Connect a new one.");
    throw new SheetsError(status === 429 || status >= 500 ? BUSY : "Google Sheets refused the responses. Disconnect the spreadsheet, then connect it again.");
  }

  return {
    /** Adds a tab for the form, with a heading for each question. Says what the spreadsheet is called and which tab it is. */
    async start(id: string, title: string, columns: SheetColumn[]): Promise<{ name: string; tab: number }> {
      const file = await google<{ properties?: { title?: string }; sheets?: { properties: { sheetId: number; title: string } }[] }>(`${id}?fields=properties.title,sheets.properties(sheetId,title)`);
      const sheets = (file.sheets ?? []).map((sheet) => sheet.properties);
      let tab: number;
      do tab = 1 + Math.floor(Math.random() * 2_000_000_000);
      while (sheets.some((sheet) => sheet.sheetId === tab));
      const wide = Math.max(26, FIRST.length + columns.length);
      await google(`${id}:batchUpdate`, {
        requests: [
          { addSheet: { properties: { sheetId: tab, title: tabName(title, sheets.map((sheet) => sheet.title)), gridProperties: { rowCount: 1000, columnCount: wide, frozenRowCount: 1 } } } },
          { updateCells: { start: { sheetId: tab, rowIndex: 0, columnIndex: 0 }, rows: [{ values: [...FIRST, ...columns.map((c) => c.label)].map(heading) }], fields: FIELDS } },
        ],
      });
      return { name: file.properties?.title ?? "", tab };
    },

    /**
     * Adds responses under the others. "fresh" are questions without a column yet: they get one after ours, and columns
     * that people added there themselves move to the right. Google does all of it or nothing.
     */
    async add({ id, tab, columns, fresh, rows, uploads }: { id: string; tab: number; columns: string[]; fresh: SheetColumn[]; rows: SheetRow[]; uploads: string }) {
      const start = FIRST.length + columns.length;
      const all = [...columns, ...fresh.map((column) => column.id)];
      await google(`${id}:batchUpdate`, {
        requests: [
          ...(fresh.length ? [{ insertDimension: { range: { sheetId: tab, dimension: "COLUMNS", startIndex: start, endIndex: start + fresh.length }, inheritFromBefore: true } }, headings(tab, fresh, columns.length)] : []),
          { appendCells: { sheetId: tab, rows: rows.map((row) => ({ values: rowCells(row, all, uploads) })), fields: FIELDS } },
        ],
      });
    },
  };
}
