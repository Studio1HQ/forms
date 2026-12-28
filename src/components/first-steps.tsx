"use client";

import Link from "next/link";
import type { Progress } from "@/lib/onboarding";
import { SHARED, useRemembered } from "@/lib/use-remembered";
import styles from "./first-steps.module.css";

/** From making a form to its first response. Shown until that arrives, or until it is hidden on this device. */
export function FirstSteps({ progress: { designed, published, id } }: { progress: Progress }) {
  const [hidden, hide] = useRemembered("first-steps");
  const [shared] = useRemembered(SHARED, false);
  if (hidden || !id) return null;
  const form = `/forms/${id}`;
  const steps = [
    { name: "Create", done: true, href: form },
    { name: "Design", done: designed, href: `${form}?view=design` },
    { name: "Publish", done: published, href: `${form}?view=fix` },
    { name: "Share", done: published && shared, href: `${form}/share` },
    { name: "First response", done: false, href: `${form}/responses` },
  ];
  const next = steps.find((step) => !step.done);
  return (
    <section aria-label="Your first form" className={styles.box}>
      <header>
        <h2>Your first form</h2>
        <span>
          {steps.filter((step) => step.done).length} of {steps.length} done
        </span>
        <button type="button" onClick={hide}>
          Hide
        </button>
      </header>
      <ol>
        {steps.map((step, i) => (
          <li key={step.name} data-done={step.done || undefined}>
            <Link href={step.href} aria-current={step === next ? "step" : undefined}>
              <i aria-hidden="true">
                {step.done ? (
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m3 7.400 2.700 2.700L11 4.600" />
                  </svg>
                ) : (
                  i + 1
                )}
              </i>
              {step.name}
              {step.done && <span className="sr-only">, done</span>}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
