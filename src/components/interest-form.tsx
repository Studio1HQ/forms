"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { BAD_EMAIL, COMPANY_SIZES, EMPTY, FOCUS_AREAS } from "@/lib/access-options";
import { api } from "@/lib/client";
import { headline } from "@/lib/fonts";
import { useSubmitType } from "@/lib/use-ready";
import { GlowPanel } from "./glow-panel";
import styles from "./interest.module.css";
import { Maker } from "./maker";
import { Wordmark } from "./wordmark";

/** People outside Studio1 ask for an account here. */
export function InterestForm() {
  const submitType = useSubmitType();
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  function show(problems: Record<string, string>, form: HTMLFormElement) {
    setFields(problems);
    form.querySelector<HTMLElement>(Object.keys(problems).map((name) => `[name="${name}"]`).join())?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError("");
    const problems: Record<string, string> = {};
    for (const control of form.querySelectorAll<HTMLInputElement>('[aria-required="true"]')) {
      if (!control.value.trim()) problems[control.name] = control.type === "email" ? BAD_EMAIL : EMPTY;
      else if (!control.validity.valid) problems[control.name] = BAD_EMAIL;
    }
    if (Object.keys(problems).length) return show(problems, form);
    setBusy(true);
    setFields({});
    const res = await api("/api/access", "POST", Object.fromEntries(new FormData(form)));
    if (res.ok) return setSent(true);
    setBusy(false);
    if (Object.keys(res.fields).length) show(res.fields, form);
    else setError(res.error);
  }

  const field = (name: string, label: string, required: boolean, control: (props: object) => ReactNode, wide = false) => (
    <div className={wide ? styles.wide : undefined}>
      <label htmlFor={name}>
        <b>
          {label}
          {required && <i aria-hidden="true"> *</i>}
        </b>
      </label>
      {control({ id: name, name, "aria-required": required, "aria-invalid": Boolean(fields[name]), "aria-describedby": `${name}-info` })}
      <p id={`${name}-info`} className={styles.problem}>
        {fields[name]}
      </p>
    </div>
  );
  const input = (type: string, autoComplete: string) =>
    function Input(props: object) {
      return <input {...props} type={type} autoComplete={autoComplete} />;
    };
  const select = (options: readonly string[]) =>
    function Select(props: object) {
      return (
        <select {...props} defaultValue="">
          <option value="" disabled>
            Select an option
          </option>
          {options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      );
    };

  return (
    <div className={styles.split}>
      <div className={styles.art}>
        <GlowPanel>
          <Link href="/" className={styles.logo}>
            <Wordmark />
          </Link>
          <Maker />
        </GlowPanel>
      </div>
      <main className={styles.side}>
        <div className={styles.sheet}>
          <h1 className={headline.className}>{sent ? "Interest registered" : "Register interest"}</h1>
          {sent ? (
            <p className={styles.note}>Thanks. Someone from Studio1 will be in touch.</p>
          ) : (
            <>
              <p className={styles.note}>One Forms is open to Studio1 members for now. Tell us who you are and we&apos;ll be in touch.</p>
              <form
                method="post"
                onSubmit={submit}
                onInput={(event) => {
                  const { name } = event.target as HTMLInputElement;
                  if (fields[name]) setFields({ ...fields, [name]: "" });
                }}
                noValidate
              >
                {field("firstName", "First name", true, input("text", "given-name"))}
                {field("lastName", "Last name", true, input("text", "family-name"))}
                {field("email", "Email", true, input("email", "email"), true)}
                {field("focus", "Area of focus", true, select(FOCUS_AREAS))}
                {field("companySize", "Company size", true, select(COMPANY_SIZES))}
                {field("company", "Company name", true, input("text", "organization"))}
                {field("jobTitle", "Job title", false, input("text", "organization-title"))}
                {field("purpose", "What is the hardest thing about collecting responses that you’d like us to solve?", false, (props) => <textarea {...props} rows={3} maxLength={1000} />, true)}
                <p role="alert">{error}</p>
                <button type={submitType} disabled={busy}>{busy ? "One moment…" : "Register interest"}</button>
                <small>Registering interest doesn&apos;t guarantee access.</small>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
