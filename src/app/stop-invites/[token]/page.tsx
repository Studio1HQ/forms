import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StopEmails } from "@/components/stop-emails";
import { isUuid } from "@/lib/forms";

export const metadata: Metadata = { title: "Stop invites", robots: { index: false }, referrer: "no-referrer" };

/** Where the link at the end of every invite leads. */
export default async function Page({ params }: PageProps<"/stop-invites/[token]">) {
  const { token } = await params;
  if (!isUuid(token)) notFound();
  return <StopEmails token={token} kind="invites" />;
}
