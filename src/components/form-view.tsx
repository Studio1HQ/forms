"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { api } from "@/lib/client";
import { toSteps, validateAnswers, visibleFields, type Answers, type AnswerValue, type Field, type FormDoc } from "@/lib/form";
import { designOf } from "@/lib/design";
import { useSubmitType } from "@/lib/use-ready";
import { tellHost } from "./embed-bridge";
import styles from "./form.module.css";
import { FormSheet } from "./form-sheet";
import { GithubStar, type GithubAccess } from "./github-star";
import { ReferralCode } from "./referral-code";

type Props = {
  doc: FormDoc;
  /** Null in previews, where nothing is sent or stored. */
  slug: string | null;
  /** Inside another site, through embed.js. */
  embed?: boolean;
  github?: GithubAccess;
  notice?: string;
  /** Code from the link the person arrived by, already known to be valid. */
  referral?: string;
  headingLevel?: "h1" | "h2";
  /** Whether One Forms' name shows when it is inside another site. FormStage shows it elsewhere. */
  branded?: boolean;
  /** Whether the owner's plan shows doc.doneLink. */
  doneLink?: boolean;
};

export function FormView({ doc, slug, embed = false, github: known = { signIn: false, login: null }, notice, referral = "", headingLevel: Title = "h1", branded = true, doneLink = false }: Props) {
  const submitType = useSubmitType();
  const [github, setGithub] = useState(known);
  const [answers, setAnswers] = useState<Answers>(() => {
    const field = referral && doc.fields.find((f) => f.type === "referral_code");
    return field ? { [field.id]: referral } : {};
  });
  const [stepIndex, setStepIndex] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState(notice ?? "");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  const draftKey = slug && `form-draft:${slug}`;

  // Answers survive a reload and the round trip to GitHub.
  useEffect(() => {
    if (!draftKey) return;
    try {
      const saved = sessionStorage.getItem(draftKey);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage can't be read while server rendering
      if (saved) setAnswers((now) => ({ ...now, ...JSON.parse(saved) }));
    } catch {
      // Storage can be blocked. The form still works without it.
    }
  }, [draftKey]);

  useEffect(() => {
    if (!done) return;
    doneRef.current?.focus();
    if (embed) tellHost("submitted");
  }, [done, embed]);

  // The GitHub window, opened from inside another site, reports back here.
  useEffect(() => {
    if (!embed) return;
    function onMessage({ origin, data }: MessageEvent) {
      if (origin !== window.location.origin || data?.source !== "one-forms-github") return;
      if (!data.login) return setMessage("GitHub sign-in didn't finish. Try again.");
      setGithub((now) => ({ ...now, login: data.login, proof: data.proof }));
      setErrors({});
      setMessage("");
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [embed]);

  const steps = toSteps(visibleFields(doc, answers));
  const current = Math.min(stepIndex, steps.length - 1);
  const step = steps[current];
  const last = current === steps.length - 1;
  // The button stays quiet until this page is filled in. Pressing it early shows what is missing.
  const missing = validateAnswers(doc, github.login ? { ...answers, ...Object.fromEntries(doc.fields.filter((f) => f.type === "github_star").map((f) => [f.id, github.login])) } : answers).errors;
  const ready = !step.fields.some((f) => missing[f.id]);

  function goTo(index: number) {
    setStepIndex(index);
    setMessage("");
    requestAnimationFrame(() => {
      const top = formRef.current?.querySelector<HTMLElement>("[data-step]");
      top?.focus({ preventScroll: true });
      top?.scrollIntoView({ block: "center" });
    });
  }

  function setAnswer(id: string, value: AnswerValue) {
    const next = { ...answers, [id]: value };
    setAnswers(next);
    setErrors((now) => Object.fromEntries(Object.entries(now).filter(([key]) => key !== id)));
    try {
      if (draftKey) sessionStorage.setItem(draftKey, JSON.stringify(next));
    } catch {}
  }

  function showErrors(found: Record<string, string>, text: string) {
    setErrors(found);
    setMessage(text);
    const first = doc.fields.find((f) => found[f.id]);
    if (first) {
      setStepIndex(Math.max(0, steps.findIndex((s) => s.fields.some((f) => f.id === first.id))));
      requestAnimationFrame(() => {
        const block = formRef.current?.querySelector<HTMLElement>(`[data-field="${first.id}"]`);
        block?.querySelector<HTMLElement>("input, select, textarea, a.pill")?.focus();
      });
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const star = doc.fields.find((f) => f.type === "github_star");
    const filled = star && github.login ? { ...answers, [star.id]: github.login } : answers;
    const { errors: found } = validateAnswers(doc, filled);
    if (star && found[star.id] && github.signIn) found[star.id] = "Continue with GitHub to confirm your account.";
    const here = last ? found : Object.fromEntries(Object.entries(found).filter(([id]) => step.fields.some((f) => f.id === id)));
    if (Object.keys(here).length) return showErrors(here, "Check the highlighted questions.");
    if (!last) return goTo(current + 1);
    if (!slug) {
      setErrors({});
      return setMessage("This is a preview, so nothing was sent.");
    }

    const website = new FormData(event.currentTarget).get("website");
    setSending(true);
    setMessage("");
    const res = await api(`/api/f/${slug}`, "POST", { answers: filled, website, ref: referral || undefined, githubProof: github.proof });
    setSending(false);
    if (!res.ok) return showErrors(res.fields, res.error);
    try {
      if (draftKey) sessionStorage.removeItem(draftKey);
    } catch {}
    setDone(true);
  }

  if (done) {
    return (
      <FormSheet design={designOf(doc)} embed={embed} branded={branded}>
        <div className={styles.done}>
          <span className={styles.check}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m5 12.500 4.500 4.500L19 7.500" />
            </svg>
          </span>
          <h1 ref={doneRef} tabIndex={-1} className={styles.title}>
            {doc.successTitle}
          </h1>
          {doc.successMessage && <p>{doc.successMessage}</p>}
          {doneLink && doc.doneLink && (
            <a href={doc.doneLink.url} target={embed ? "_blank" : undefined} rel="noreferrer" className={`pill mt-6 ${styles.primary}`}>
              {doc.doneLink.label}
            </a>
          )}
        </div>
      </FormSheet>
    );
  }

  return (
    <FormSheet design={designOf(doc)} embed={embed} branded={branded}>
      <form ref={formRef} onSubmit={submit} noValidate className={`${styles.body} ${current > 0 ? styles.later : ""}`}>
        <Title data-step={step.section ? undefined : ""} tabIndex={-1} className={styles.title}>
          {doc.title}
        </Title>
        {current === 0 && doc.intro && (
          <div className={styles.intro}>
            {doc.intro.split(/\n{2,}/).map((p, i) => (
              <p key={i} className="whitespace-pre-line">
                {p}
              </p>
            ))}
          </div>
        )}
        {step.section && (
          <>
            <h2 data-step tabIndex={-1} className={styles.section}>
              {step.section.label}
            </h2>
            {step.section.help && <p>{step.section.help}</p>}
          </>
        )}
        <div className={styles.fields}>
          {step.fields.map((field) => (
            <FieldBlock
              key={field.id}
              field={field}
              value={answers[field.id]}
              error={errors[field.id]}
              onChange={(v) => setAnswer(field.id, v)}
              slug={slug}
              embed={embed}
              github={github}
              referral={referral}
            />
          ))}
        </div>
        <div className="sr-only" aria-hidden="true">
          <label>
            Leave this empty
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        {last && doc.note && <p className="mt-5 text-sm italic">{doc.note}</p>}
        <p role="alert" className="mt-5 text-sm text-bad empty:hidden">
          {message}
        </p>
        <div className={styles.actions}>
          {current > 0 && (
            <button type="button" className="pill" disabled={sending} onClick={() => goTo(current - 1)}>
              Back
            </button>
          )}
          <button type={submitType} className={`pill ${styles.primary}`} data-quiet={!ready || undefined} disabled={sending}>
            {sending ? "Sending…" : last ? doc.submitLabel : "Next"}
          </button>
        </div>
      </form>
    </FormSheet>
  );
}

const INPUT_TYPES: Partial<Record<Field["type"], string>> = { email: "email", phone: "tel", url: "url", date: "date" };

const AUTOCOMPLETE: [RegExp, string][] = [
  [/^first name$/i, "given-name"],
  [/^(last name|surname)$/i, "family-name"],
  [/^(full |your )?name$/i, "name"],
];

type BlockProps = {
  field: Field;
  value: AnswerValue | undefined;
  error: string | undefined;
  onChange: (value: AnswerValue) => void;
  slug: string | null;
  embed: boolean;
  github: GithubAccess;
  referral: string;
};

function FieldBlock({ field, value, error, onChange, slug, embed, github, referral }: BlockProps) {
  const id = `f-${field.id}`;
  const text = typeof value === "string" ? value : "";
  const describedBy = [field.help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  const span = field.half ? "" : styles.wide;
  const label = field.label || "Untitled question";

  const mark = field.required && <span aria-hidden="true"> *</span>;
  const help = field.help && (
    <p id={`${id}-help`} className="mb-2 text-sm text-dim">
      {field.help}
    </p>
  );
  const problem = error && (
    <p id={`${id}-error`} className="mt-2 text-sm text-bad">
      {error}
    </p>
  );
  const shared = { id, "aria-invalid": Boolean(error), "aria-describedby": describedBy };

  if (field.type === "radio" || field.type === "checkboxes") {
    const many = field.type === "checkboxes";
    const chosen = Array.isArray(value) ? value : [];
    return (
      <fieldset data-field={field.id} className={span} aria-describedby={describedBy}>
        <legend className="mb-2 text-sm font-medium">
          {label}
          {mark}
        </legend>
        {help}
        <div className={styles.choices} data-short={field.options.length > 1 && field.options.every((o) => o.length <= 24) || undefined}>
          {field.options.map((option) => (
            <label key={option} className={styles.choice}>
              <input
                type={many ? "checkbox" : "radio"}
                name={id}
                className="tick"
                checked={many ? chosen.includes(option) : value === option}
                onChange={(e) =>
                  onChange(many ? (e.target.checked ? [...chosen, option] : chosen.filter((o) => o !== option)) : option)
                }
              />
              {option}
            </label>
          ))}
        </div>
        {problem}
      </fieldset>
    );
  }

  if (field.type === "consent") {
    return (
      <div data-field={field.id} className={span}>
        <label className={styles.choice}>
          <input {...shared} type="checkbox" className="tick" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
          <span>
            {label}
            {mark}
          </span>
        </label>
        {field.help && (
          <p id={`${id}-help`} className="mt-2 text-sm text-dim">
            {field.help}
          </p>
        )}
        {problem}
      </div>
    );
  }

  let control: ReactNode;
  if (field.type === "github_star") {
    control = <GithubStar field={field} value={text} onChange={onChange} slug={slug} github={github} referral={referral} embed={embed} inputProps={shared} />;
  } else if (field.type === "referral_code") {
    control = <ReferralCode value={text} onChange={onChange} slug={slug} inputProps={shared} />;
  } else if (field.type === "long_text") {
    control = <textarea {...shared} rows={5} className="control" value={text} onChange={(e) => onChange(e.target.value)} />;
  } else if (field.type === "select") {
    control = (
      <select {...shared} className="control" value={text} onChange={(e) => onChange(e.target.value)}>
        <option value="" disabled={field.required}>
          Select an option
        </option>
        {field.options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    );
  } else {
    control = (
      <input
        {...shared}
        type={INPUT_TYPES[field.type] ?? "text"}
        inputMode={field.type === "number" ? "decimal" : undefined}
        autoComplete={
          field.type === "email" ? "email" : field.type === "phone" ? "tel" : AUTOCOMPLETE.find(([r]) => r.test(label))?.[1]
        }
        className="control"
        value={text}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }

  return (
    <div data-field={field.id} className={`${span} flex flex-col`}>
      <label htmlFor={id} className="mb-2 text-sm font-medium">
        {label}
        {mark}
      </label>
      {help}
      <div className="mt-auto">{control}</div>
      {problem}
    </div>
  );
}
