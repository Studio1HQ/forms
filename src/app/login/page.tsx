import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthScreen } from "@/components/auth-screen";
import { EMAIL_EXAMPLE } from "@/lib/access";
import { getUser } from "@/lib/auth";
import { nextPath } from "@/lib/next-path";
import { shownProviders } from "@/lib/providers";

export const metadata: Metadata = { title: "Log in", alternates: { canonical: "/login" } };

const UNFINISHED = "That sign-in didn't finish. Try again.";
/** By the code Better Auth, or a check in lib/auth.ts, adds to the address. */
const PROBLEMS: Record<string, string> = {
  internal_server_error: "We couldn't log you in just now. Nothing was lost. Try again in a moment.",
  invite: "One Forms is open to Studio1 members for now. Use an account with your @studio1hq.com email.",
  unverified: "Verify your email with Google or GitHub first, then try again.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[]; error?: string | string[] }> }) {
  const { next: wanted, error } = await searchParams;
  const next = wanted === "mcp" ? "mcp" : undefined;
  if (await getUser()) redirect(nextPath(next));
  return <AuthScreen initialMode="login" next={next} providers={shownProviders()} emailExample={EMAIL_EXAMPLE} problem={typeof error === "string" ? (PROBLEMS[error] ?? UNFINISHED) : undefined} />;
}
