import type { Metadata } from "next";
import Link from "next/link";
import { DashboardFrame } from "@/components/dashboard-frame";
import { GlowPanel } from "@/components/glow-panel";
import { NotFoundArt } from "@/components/not-found-art";
import { Wordmark } from "@/components/wordmark";
import { getUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Page not found" };

/** With an account it stays inside the dashboard. Everyone else sees the landing page's art. */
export default async function NotFound() {
  const user = await getUser();
  if (user) {
    return (
      <DashboardFrame user={user} flush>
        <NotFoundArt silver>
          <h1 className="display">Page not found</h1>
          <p className="text-dim">It was deleted, or the link is wrong.</p>
          <Link href="/dashboard" className="pill pill-solid">
            Back to dashboard
          </Link>
        </NotFoundArt>
      </DashboardFrame>
    );
  }
  return (
    <div className="flex h-dvh flex-col">
      <GlowPanel>
        <header className="flex h-16 flex-none items-center px-5 sm:px-8">
          <Link href="/">
            <Wordmark className="text-[#f4f1ea]" />
          </Link>
        </header>
        <main className="flex min-h-0 flex-1 px-4 pb-6 text-[#0b0b0b] sm:px-8 sm:pb-16">
          <NotFoundArt>
            <h1 className="display">Page not found</h1>
            <p>It moved, or the link is wrong.</p>
            <Link href="/" className="pill bg-(--night) text-white hover:bg-[#3b3935]">
              Go to home
            </Link>
          </NotFoundArt>
        </main>
      </GlowPanel>
    </div>
  );
}
