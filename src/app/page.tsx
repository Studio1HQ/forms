import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { GlowPanel } from "@/components/glow-panel";
import styles from "@/components/glow.module.css";
import { Header } from "@/components/header";
import { PromptBox } from "@/components/prompt-box";
import { headline } from "@/lib/fonts";
import { AGENTS } from "@/lib/agents";
import { getUser } from "@/lib/auth";
import { DESCRIPTION, jsonLd, siteUrl } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  // The landing page is only for people who are logged out.
  if (await getUser()) redirect("/dashboard");
  return (
    <GlowPanel>
      <Header />
      <main className={styles.content}>
        <Link href="/login?next=mcp" className={styles.announce}>
          <span className={styles.mcp}>
            <Image src="/agents/mcp.svg" alt="" width={16} height={16} unoptimized />
            Try MCP
          </span>
          <span className={styles.logos}>
            {AGENTS.map((agent) => (
              <Image key={agent.id} src={`/agents/${agent.id}.svg`} alt={agent.name} title={agent.name} width={16} height={16} data-mono={agent.mono} unoptimized />
            ))}
          </span>
          <svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 7h8M7.5 3.5 11 7l-3.5 3.5" />
          </svg>
        </Link>
        <h1 className={headline.className}>
          <span className={styles.titleTop}>Describe a form.</span> <span className={styles.titleBelow}>Get one you can share.</span>
        </h1>
        <p className={styles.lead}>
          Write what you need to ask. One Forms builds the form, checks every answer and stores the responses in your database.
        </p>
        <div className={styles.prompt}>
          <PromptBox signedIn={false} />
        </div>
      </main>
      <footer className={styles.footer}>
        <a href="https://www.studio1hq.com" className={styles.maker}>
          A product by
          <picture>
            <source srcSet="/studio1-orange.svg" media="(max-aspect-ratio: 1/1)" />
            <img src="/studio1-orange-on-dark.svg" alt="Studio1" width={92} height={22} />
          </picture>
        </a>
      </footer>
      <script
        {...jsonLd({
          "@graph": [
            { "@type": "Organization", "@id": "https://www.studio1hq.com/#organization", name: "Studio1", url: "https://www.studio1hq.com" },
            { "@type": "WebSite", name: "One Forms", url: siteUrl, publisher: { "@id": "https://www.studio1hq.com/#organization" } },
            {
              "@type": "WebApplication",
              name: "One Forms",
              url: siteUrl,
              description: DESCRIPTION,
              applicationCategory: "BusinessApplication",
              operatingSystem: "Web",
              publisher: { "@id": "https://www.studio1hq.com/#organization" },
            },
          ],
        })}
      />
    </GlowPanel>
  );
}
