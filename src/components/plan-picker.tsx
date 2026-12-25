"use client";

import { useRouter } from "next/navigation";
import { useState, type CSSProperties, type ReactNode } from "react";
import { CURRENCIES, FREE_FEATURES, PLANS, money, yearly, type Currency, type Period, type Plan } from "@/lib/plans";
import { PlanIcon, type PlanIconName } from "./plan-icons";
import styles from "./dashboard.module.css";

const LABELS: Record<Currency, string> = { INR: "₹ INR", USD: "$ USD" };

/** Each plan has a colour, for its card, button and icons. White text is readable on all of them. */
const TONES: Record<string, string> = { free: "#087f5b", starter: "#1971c2", growth: "#6741d9", scale: "#c2410c" };

function remember(currency: Currency) {
  document.cookie = `currency=${currency}; path=/; max-age=31536000; samesite=lax`;
}

function Feature({ icon, children }: { icon: PlanIconName; children: ReactNode }) {
  return (
    <li>
      <PlanIcon name={icon} />
      <span>{children}</span>
    </li>
  );
}

type Props = { current: string; initialCurrency: Currency; links: Record<string, string> };

export function PlanPicker({ current, initialCurrency, links }: Props) {
  const [period, setPeriod] = useState<Period>("monthly");
  const [currency, setCurrency] = useState(initialCurrency);
  const router = useRouter();
  const price = (plan: Plan) => (period === "yearly" ? yearly(plan.price[currency]) : plan.price[currency]);

  function pick(next: Currency) {
    setCurrency(next);
    remember(next);
    router.refresh(); // The sidebar shows a price too.
  }

  return (
    <div className={styles.plans}>
      <div className={styles.plansTop}>
        <h1>Plans starting at {money(PLANS[1].price[currency], currency)}</h1>
        <div className={styles.switches}>
          <div role="group" aria-label="Currency">
            {CURRENCIES.map((code) => (
              <button key={code} type="button" aria-pressed={currency === code} onClick={() => pick(code)}>
                {LABELS[code]}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Pay">
            <button type="button" aria-pressed={period === "monthly"} onClick={() => setPeriod("monthly")}>
              Monthly
            </button>
            <button type="button" aria-pressed={period === "yearly"} onClick={() => setPeriod("yearly")}>
              Yearly <span className={styles.tag}>1 month free</span>
            </button>
          </div>
        </div>
      </div>
      <ul>
        {PLANS.map((plan, i) => (
          <li key={plan.id} style={{ "--tone": TONES[plan.id] } as CSSProperties} data-recommended={(plan.id === "growth" && plan.id !== current) || undefined}>
            <h2>
              {plan.name}
              {plan.id === current ? (
                <span className={styles.tag} data-current>
                  Current plan
                </span>
              ) : (
                plan.id === "growth" && <span className={styles.tag} data-recommended>Recommended</span>
              )}
            </h2>
            <p>{plan.about}</p>
            <p className={styles.price}>
              {money(price(plan), currency)}
              <span>/{period === "yearly" ? "yr" : "mo"}</span>
            </p>
            {plan.id === current ? (
              <span className={styles.choose} data-current>
                Your plan
              </span>
            ) : plan.id === "free" ? (
              <span className={styles.choose} data-current>
                Included
              </span>
            ) : (
              <a className={styles.choose} href={links[`${plan.id}_${period}_${currency}`]}>
                Choose {plan.name}
              </a>
            )}
            <ul>
              {i > 0 && <Feature icon="included">Everything in {PLANS[i - 1].name}</Feature>}
              <Feature icon="credits">{i > 0 ? `${plan.credits.toLocaleString("en")} AI credits a month` : `${plan.credits} AI credits to start, once`}</Feature>
              {i > 0 && (
                <Feature icon="price">{money(price(plan) / (plan.credits * (period === "yearly" ? 12 : 1)), currency, 2)} for each credit</Feature>
              )}
              <Feature icon="blast">
                {plan.blast.toLocaleString("en")} blast emails
                <span className={styles.tag}>Soon</span>
              </Feature>
              {plan.setups > 0 && (
                <Feature icon="setup">
                  {plan.setups} setup {plan.setups === 1 ? "request" : "requests"} a month
                </Feature>
              )}
              {plan.id === "starter" && <Feature icon="unbranded">No One Forms name on your forms</Feature>}
              {plan.id === "growth" && <Feature icon="link">A button to your site after people submit</Feature>}
              {plan.id === "scale" && <Feature icon="first">Your requests go to the front of the queue</Feature>}
              {i === 0 &&
                FREE_FEATURES.map(({ icon, text }) => (
                  <Feature key={icon} icon={icon}>
                    {text}
                  </Feature>
                ))}
            </ul>
          </li>
        ))}
      </ul>
      <p>Each time AI changes a form, it uses one credit. Templates, blank forms and MCP don&apos;t use credits. Blast emails are counted each month and are coming soon. With a setup request, Studio1 builds or designs a form, adds it to your website or connects another tool for you.</p>
    </div>
  );
}
