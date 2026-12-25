import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthScreen } from "@/components/auth-screen";
import { JOIN } from "@/lib/access";
import { getUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Request access",
  description: "One Forms is open to Studio1 members for now. Ask for an invitation to make forms with AI.",
  alternates: { canonical: "/request" },
};

export default async function Page() {
  if (await getUser()) redirect("/dashboard");
  if (JOIN.path !== "/request") redirect(JOIN.path);
  return <AuthScreen initialMode="request" providers={[]} />;
}
