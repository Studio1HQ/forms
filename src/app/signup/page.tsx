import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthScreen } from "@/components/auth-screen";
import { getUser } from "@/lib/auth";
import { nextPath } from "@/lib/next-path";
import { shownProviders } from "@/lib/social-login";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Create a One Forms account to make forms with AI, share them and collect responses.",
  alternates: { canonical: "/signup" },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const next = (await searchParams).next === "mcp" ? "mcp" : undefined;
  if (await getUser()) redirect(nextPath(next));
  return <AuthScreen initialMode="signup" next={next} providers={shownProviders()} />;
}
