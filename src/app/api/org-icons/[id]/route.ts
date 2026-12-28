import { readIcon } from "@/lib/orgs";

/** Whoever knows the id can see the icon: people in the organization, and those with its invite link. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const icon = await readIcon((await params).id);
  if (!icon) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(icon), { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=31536000, immutable" } });
}
