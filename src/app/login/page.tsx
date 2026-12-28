import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthScreen } from "@/components/auth-screen";
import { EMAIL_EXAMPLE, JOIN, MEMBERS_ONLY } from "@/lib/access";
import { getUser } from "@/lib/auth";
import { offersEmail } from "@/lib/email";
import { knownNext, nextPath } from "@/lib/next-path";
import { shownProviders } from "@/lib/providers";

export const metadata: Metadata = { title: "Log in", alternates: { canonical: "/login" } };

const UNFINISHED = "That sign-in didn't finish. Try again.";
/** By the code Better Auth, or a check in lib/auth.ts, adds to the address. */
const PROBLEMS: Record<string, string> = {
  internal_server_error: "We couldn't log you in just now. Nothing was lost. Try again in a moment.",
  invite: "One Forms is open to Studio1 members for now. Use an account with your @studio1hq.com email.",
  unverified: "Verify your email with Google or GitHub first, then try again.",
  confirm: "Log in, then open the link in the email again. If you didn't choose this account's password, use \"Forgot password\": that confirms your email too.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[]; error?: string | string[] }> }) {
  const { next: wanted, error } = await searchParams;
  const next = knownNext(wanted);
  if (await getUser()) redirect(nextPath(next));
  return <AuthScreen initialMode="login" next={next} providers={shownProviders()} emailExample={EMAIL_EXAMPLE} requestPath={MEMBERS_ONLY ? JOIN.path : undefined} canReset={offersEmail()} problem={typeof error === "string" ? (PROBLEMS[error] ?? UNFINISHED) : undefined} />;
}
