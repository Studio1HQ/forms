import "server-only";
import { cache } from "react";
import { eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";

const { forms } = schema;
const some = (condition: ReturnType<typeof sql>) => sql<boolean>`coalesce(bool_or(${condition}), false)`;
const published = some(sql`${forms.status} <> 'draft' or ${forms.responses} > 0`);
/** The form to go on with: a live one before a draft, and the one that changed last. */
const latest = (column: typeof forms.id | typeof forms.slug) => sql<string | null>`(array_agg(${column}::text order by (${forms.status} = 'live') desc, ${forms.updatedAt} desc))[1]`;

/** Whether this person has ever published a form. */
export const hasPublished = cache(async (userId: string): Promise<boolean> => {
  const [row] = await (await getDb()).select({ published }).from(forms).where(eq(forms.ownerId, userId));
  return row.published;
});

/** How far someone has come with the forms they made, for the steps on the dashboard. */
export async function progressOf(userId: string) {
  const [row] = await (await getDb())
    .select({
      made: sql<number>`count(*)::int`,
      designed: some(sql`coalesce(${forms.doc}->'design'->>'banner', '') <> '' or ${forms.doc}->'design'->>'theme' = 'light'`),
      published,
      responded: some(sql`${forms.responses} > 0`),
      id: latest(forms.id),
      slug: latest(forms.slug),
    })
    .from(forms)
    .where(eq(forms.ownerId, userId));
  return row;
}
export type Progress = Awaited<ReturnType<typeof progressOf>>;
