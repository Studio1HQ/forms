import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { InterestForm } from "@/components/interest-form";
import { JOIN } from "@/lib/access";
import { getUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Register interest",
  description: "One Forms is open to Studio1 members for now. Ask for an invitation to make forms with AI.",
  alternates: { canonical: "/request" },
};

export default async function Page() {
  if (await getUser()) redirect("/dashboard");
  if (JOIN.path !== "/request") redirect(JOIN.path);
  return <InterestForm />;
}
