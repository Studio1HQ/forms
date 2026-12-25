import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ResetPassword } from "@/components/password-reset";

// The address holds the secret from the email, so it isn't passed on to other sites.
export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  if (typeof token !== "string" || !token) redirect("/forgot-password");
  return <ResetPassword token={token} />;
}
