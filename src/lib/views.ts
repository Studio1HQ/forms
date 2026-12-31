import "server-only";
import { and, count, desc, eq, gt, ne, sql } from "drizzle-orm";
import { linkRows } from "./referrers";
import { getDb, onWorkers, schema } from "@/db";
import { findReferral } from "./forms";
import { clip, deviceOf, placeName, referrerHost, sourceName, type Device } from "./sources";

const { views: v, referrals, submissions } = schema;

export const RANGES = { "24h": "Past 24 hours", "7d": "Past 7 days", "30d": "Past 30 days", "90d": "Past 90 days" } as const;
export type Range = keyof typeof RANGES;
const SPAN: Record<Range, string> = { "24h": "24 hours", "7d": "7 days", "30d": "30 days", "90d": "90 days" };
/** The chart counts in pieces this long, so the browser can add them up into hours and days of its own time zone. */
export const SLOT = 900;
/** The newest views, for the Live traffic list. */
const LIVE = 96;

/** Where Cloudflare places the visitor's network. Other hosts don't say. */
async function placeOf() {
  if (!onWorkers) return { country: "", region: "", city: "" };
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const cf = (getCloudflareContext() as unknown as { cf?: { country?: string; region?: string; city?: string } }).cf;
  // "T1" is Tor, and "XX" is unknown.
  const country = /^[A-Z]{2}$/.test(cf?.country ?? "") && cf?.country !== "XX" ? cf!.country! : "";
  return { country, region: clip(cf?.region), city: clip(cf?.city) };
}

type Sent = { referrer?: unknown; ref?: unknown; utmSource?: unknown; utmMedium?: unknown; utmCampaign?: unknown; embed?: unknown };

/** Stores one view of a live form. The IP address is never passed in. */
export async function recordView(formId: string, request: Request, sent: Sent) {
  const [place, referral] = await Promise.all([placeOf(), typeof sent.ref === "string" && sent.ref ? findReferral(formId, sent.ref) : null]);
  await (await getDb()).insert(v).values({
    formId,
    referrer: referrerHost(typeof sent.referrer === "string" ? sent.referrer : "", request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? ""),
    utmSource: clip(sent.utmSource),
    utmMedium: clip(sent.utmMedium),
    utmCampaign: clip(sent.utmCampaign),
    referralId: referral?.id,
    ...place,
    device: deviceOf(request.headers.get("user-agent") ?? ""),
    embed: sent.embed === true,
  });
}

export type Share = { label: string; count: number };

/** Adds up rows that have the same label, largest first. */
function shares(rows: { label: string; count: number }[]): Share[] {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(row.label, (totals.get(row.label) ?? 0) + row.count);
  return [...totals].map(([label, total]) => ({ label, count: total })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

/** Everything the Insights page shows. Counted in the database. */
export async function insights(formId: string, range: Range) {
  const db = await getDb();
  const mine = eq(v.formId, formId);
  const within = (span: string) => sql`${v.createdAt} > now() - ${span}::interval`;
  const recent = and(mine, within(SPAN[range]));
  const since = (span: string) => sql<number>`(count(*) filter (where ${within(span)}))::int`;

  const [[totals], slots, sources, places, utmSources, utmCampaigns, devices, opened, live, sent, codes] = await Promise.all([
    db.select({ all: count(), day: since("24 hours"), week: since("7 days"), month: since("30 days"), inRange: since(SPAN[range]) }).from(v).where(mine),
    db
      .select({ slot: sql<number>`floor(extract(epoch from ${v.createdAt}) / ${sql.raw(String(SLOT))})::int`, count: count() })
      .from(v)
      .where(recent)
      .groupBy(sql`1`),
    db.select({ referrer: v.referrer, embed: v.embed, count: count() }).from(v).where(recent).groupBy(v.referrer, v.embed),
    db.select({ city: v.city, region: v.region, country: v.country, count: count() }).from(v).where(recent).groupBy(v.city, v.region, v.country),
    db.select({ label: v.utmSource, count: count() }).from(v).where(and(recent, ne(v.utmSource, ""))).groupBy(v.utmSource),
    db.select({ label: v.utmCampaign, count: count() }).from(v).where(and(recent, ne(v.utmCampaign, ""))).groupBy(v.utmCampaign),
    db.select({ device: v.device, count: count() }).from(v).where(recent).groupBy(v.device),
    // Views and responses are each counted once for all codes, as in listReferrals. Those without a code have no id.
    db.select({ id: v.referralId, count: count() }).from(v).where(recent).groupBy(v.referralId),
    db
      .select({ id: v.id, referrer: v.referrer, embed: v.embed, city: v.city, region: v.region, country: v.country, device: v.device, createdAt: v.createdAt })
      .from(v)
      .where(mine)
      .orderBy(desc(v.createdAt))
      .limit(LIVE),
    db
      .select({ id: submissions.referralId, count: count() })
      .from(submissions)
      .where(and(eq(submissions.formId, formId), gt(submissions.createdAt, sql`now() - ${SPAN[range]}::interval`)))
      .groupBy(submissions.referralId),
    db.select({ id: referrals.id, name: referrals.name, code: referrals.code }).from(referrals).where(eq(referrals.formId, formId)),
  ]);
  const responses = sent.reduce((sum, row) => sum + row.count, 0);

  // Regions are shown inside the country most visitors are in, and the country's name outside it.
  const byCountry = shares(places.filter((p) => p.country).map((p) => ({ label: p.country, count: p.count })));
  const home = byCountry[0]?.label ?? "";
  const DEVICES: Record<Device, string> = { desktop: "Computer", mobile: "Phone", tablet: "Tablet" };

  return {
    totals,
    responses,
    slots: slots.map((s) => [s.slot, s.count] as [number, number]),
    sources: shares(sources.map((s) => ({ label: sourceName(s.referrer, s.embed), count: s.count }))),
    // Left out when nothing is known, as on a host that isn't Cloudflare.
    places: home ? shares(places.map((p) => ({ label: placeName(p, home) || "Unknown", count: p.count }))) : [],
    utmSources: shares(utmSources),
    utmCampaigns: shares(utmCampaigns),
    devices: shares(devices.map((d) => ({ label: DEVICES[d.device], count: d.count }))),
    // Only a form that has codes gets the table.
    links: codes.length ? linkRows(codes, opened, sent) : [],
    live: live.map((row) => ({ id: row.id, source: sourceName(row.referrer, row.embed), place: placeName(row, home), device: DEVICES[row.device], at: row.createdAt })),
  };
}
export type Insights = Awaited<ReturnType<typeof insights>>;
