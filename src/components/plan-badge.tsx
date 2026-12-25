"use client";

import Link from "next/link";
import { useRef } from "react";
import { planOf } from "@/lib/plans";
import styles from "./plan-badge.module.css";

/** The plan in the corner of the dashboard. It opens a card with what is left and the way up. */
export function PlanBadge({ plan, credits, upgradePrice }: { plan: string; credits: number; upgradePrice: string }) {
  const card = useRef<HTMLDivElement>(null);
  const { name } = planOf(plan);
  const free = plan === "free";
  const left = `${credits} ${free ? "free " : ""}credit${credits === 1 ? "" : "s"} left.`;
  return (
    <>
      <button
        type="button"
        className={styles.badge}
        data-free={free || undefined}
        popoverTarget="plan-card"
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          Object.assign(card.current!.style, { top: `${box.bottom + 6}px`, left: `${box.left}px` });
        }}
      >
        {name} plan
      </button>
      <div ref={card} id="plan-card" popover="auto" role="group" aria-label="Your plan" className={styles.card}>
        <b>You’re on {name}</b>
        <p>{free ? `${left} Move up when you need more.` : left}</p>
        <Link href="/settings/plans">{free ? `Upgrade for ${upgradePrice}/mo` : "Change plan"}</Link>
      </div>
    </>
  );
}
