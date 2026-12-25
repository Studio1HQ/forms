import { JOIN } from "@/lib/access";
import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/header";
import { FAQ, jsonLd } from "@/lib/site";

export const metadata: Metadata = {
  title: "How One Forms works",
  description: "How to make a form with AI, check GitHub stars, track referral codes, export responses and connect a coding agent over MCP.",
  alternates: { canonical: "/help" },
};

export default function Help() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-16">
        <h1 className="display text-5xl">How One Forms works</h1>
        {FAQ.map(({ q, a }) => (
          <section key={q} className="mt-10">
            <h2 className="text-xl font-medium tracking-tight">{q}</h2>
            <p className="mt-2 text-dim">{a}</p>
          </section>
        ))}
        <Link href={JOIN.path} className="pill pill-solid mt-12">
          Make a form
        </Link>
      </main>
      <script
        {...jsonLd({
          "@type": "FAQPage",
          mainEntity: FAQ.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
        })}
      />
    </>
  );
}
