"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/client";
import { PLANS, type Period } from "@/lib/plans";
import { useSubmitType } from "@/lib/use-ready";
import styles from "./dashboard.module.css";

type Account = { email: string; plan: string; planUntil: string | null; credits: number };

const day = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

/** For Studio1: gives an account a plan once it has paid, or ends one. */
export function AccountPlans() {
  const router = useRouter();
  const submitType = useSubmitType();
  const [email, setEmail] = useState("");
  const [plan, setPlan] = useState<string>(PLANS[1].id);
  const [period, setPeriod] = useState<Period>("monthly");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setStatus("");
    const res = await api<Account>("/api/accounts/plan", "POST", { email, plan, period, note });
    setBusy(false);
    if (!res.ok) return setStatus(res.error);
    const { planUntil, credits } = res.data;
    const name = PLANS.find((p) => p.id === res.data.plan)?.name ?? res.data.plan;
    setStatus(`${res.data.email} is on ${name}${planUntil ? ` until ${day.format(new Date(planUntil))}` : ""}, with ${credits} credits.`);
    setEmail("");
    setNote("");
    router.refresh();
  }

  return (
    <form onSubmit={submit} noValidate className={`${styles.panel} ${styles.fields}`}>
      <label>
        <span>Account email</span>
        <input className="control" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label>
        <span>Plan</span>
        <select className="control" value={plan} onChange={(e) => setPlan(e.target.value)}>
          {PLANS.map(({ id, name, credits }) => (
            <option key={id} value={id}>
              {id === "free" ? "Free: ends their plan now" : `${name}: ${credits} credits a month`}
            </option>
          ))}
        </select>
      </label>
      {plan !== "free" && (
        <label>
          <span>They paid for</span>
          <select className="control" value={period} onChange={(e) => setPeriod(e.target.value as Period)}>
            <option value="monthly">A month</option>
            <option value="yearly">A year</option>
          </select>
        </label>
      )}
      <label>
        <span>Note, such as the payment&apos;s number</span>
        <input className="control" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <div className={styles.sendRow}>
        <button type={submitType} className="pill pill-solid" disabled={busy || !email.trim()}>
          Set plan
        </button>
        <p role="status">{status}</p>
      </div>
    </form>
  );
}
