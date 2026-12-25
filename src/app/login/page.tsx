import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthScreen } from "@/components/auth-screen";
import { getUser } from "@/lib/auth";
import { nextPath } from "@/lib/next-path";
import { shownProviders } from "@/lib/social-login";

export const metadata: Metadata = { title: "Log in", alternates: { canonical: "/login" } };

const PROBLEMS: Record<string, string> = {
  social: "That sign-in didn't finish. Try again.",
  unavailable: "We couldn't log you in just now. Nothing was lost. Try again in a moment.",
  invite: "One Forms is open to Studio1 members for now. To ask for an invitation, choose Register interest on the home page.",
  unverified: "Verify your email with Google or GitHub first, then try again.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[]; problem?: string | string[] }> }) {
  const { next: wanted, problem } = await searchParams;
  const next = wanted === "mcp" ? "mcp" : undefined;
  if (await getUser()) redirect(nextPath(next));
  return <AuthScreen initialMode="login" next={next} providers={shownProviders()} problem={typeof problem === "string" ? PROBLEMS[problem] : undefined} />;
}
