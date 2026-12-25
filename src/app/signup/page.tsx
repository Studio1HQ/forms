import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthScreen } from "@/components/auth-screen";
import { EMAIL_EXAMPLE } from "@/lib/access";
import { getUser } from "@/lib/auth";
import { nextPath } from "@/lib/next-path";
import { shownProviders } from "@/lib/providers";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Create a One Forms account to make forms with AI, share them and collect responses.",
  alternates: { canonical: "/signup" },
};

type Query = { next?: string | string[]; invite?: string | string[] };

export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const { next: wanted, invite } = await searchParams;
  const next = wanted === "mcp" ? "mcp" : undefined;
  if (await getUser()) redirect(nextPath(next));
  return <AuthScreen initialMode="signup" next={next} invite={typeof invite === "string" ? invite : undefined} providers={shownProviders()} emailExample={EMAIL_EXAMPLE} />;
}
