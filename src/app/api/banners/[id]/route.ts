import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { isImageId } from "@/lib/design";

/** Public, like the forms that show it. A new picture gets a new id, so this never changes. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isImageId(id)) return new Response(null, { status: 404 });
  const db = await getDb();
  const [row] = await db.select({ jpeg: schema.banners.jpeg }).from(schema.banners).where(eq(schema.banners.id, id));
  if (!row) return new Response(null, { status: 404 });
  return new Response(Buffer.from(row.jpeg, "base64"), {
    headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=31536000, immutable" },
  });
}
