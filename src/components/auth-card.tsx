import Link from "next/link";
import type { ReactNode } from "react";
import { headline } from "@/lib/fonts";
import { GlowPanel } from "./glow-panel";
import styles from "./glow.module.css";
import { Maker } from "./maker";
import { Wordmark } from "./wordmark";

/** The page around logging in, signing up and choosing a new password. */
export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <GlowPanel>
      <header className="flex h-16 items-center px-5 sm:px-8">
        <Link href="/">
          <Wordmark className="text-[#f4f1ea]" />
        </Link>
      </header>
      <main className={styles.content}>
        <div className={styles.card}>
          <h1 className={`${headline.className} ${styles.cardTitle}`}>{title}</h1>
          {children}
        </div>
      </main>
      <Maker />
    </GlowPanel>
  );
}
