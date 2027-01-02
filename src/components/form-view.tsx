"use client";

import { Star } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { api } from "@/lib/client";
import { displayAnswer, givenGithub, gridKey, isBlock, isGrid, offersAgain, otherAnswer, parseProfile, PROFILE_SITES, scaleOf, siteOf, toSteps, typedOther, validateAnswers, visibleFields, type Answers, type AnswerValue, type Field, type FormDoc, type StoredAnswer } from "@/lib/form";
import { designOf } from "@/lib/design";
import { keepCode, keptCode } from "@/lib/kept-code";
import { plainText } from "@/lib/links";
import { useSubmitType } from "@/lib/use-ready";
import { videoPlayer } from "@/lib/video";
import { tellHost } from "./embed-bridge";
import styles from "./form.module.css";
import { FormSheet } from "./form-sheet";
import { GithubStar, type GithubAccess, type GivenGithub } from "./github-star";
import { Linked, Prose, Styled } from "./linked";
import { PictureAnswer } from "./picture-answer";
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
  /** The form anyone can try. It works like a published one, but sends nothing. */
  example?: boolean;
};

/** Kept in this tab, for a reload and the round trip to GitHub. Storage can be blocked, and the form works without it. */
const kept = (key: string | null) => {
  try {
    return key && sessionStorage.getItem(key);
  } catch {
    return null;
  }
};
const keep = (key: string | null, value: string | null) => {
  if (!key) return;
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {}
};

export function FormView({ doc, slug, embed = false, github: known = { signIn: false, login: null }, notice, referral = "", headingLevel: Title = "h1", branded = true, doneLink = false, example = false }: Props) {
  const submitType = useSubmitType();
  const [github, setGithub] = useState(known);
  const blank = (): Answers => {
    const field = referral && doc.fields.find((f) => f.type === "referral_code");
    return field ? { [field.id]: referral } : {};
  };
  const [answers, setAnswers] = useState(blank);
  /** The newest answers. An upload answers its question some time after it began, and must not undo what was typed since. */
  const latest = useRef(answers);
  const [stepIndex, setStepIndex] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState(notice ?? "");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  /** What was sent, to read again afterwards. */
  const [sent, setSent] = useState<StoredAnswer[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  const draftKey = slug && `form-draft:${slug}`;
  const pageKey = slug && `form-page:${slug}`;
  /** On its own page, each page of the form is a step in the browser's history, so a phone's Back button goes to the page before. Another site's history isn't ours. */
  const tracked = !embed && (Boolean(slug) || example);

  // A star question that asks for GitHub sign-in is answered by the account that signed in.
  // One that comes after a question for their GitHub profile is answered by that.
  const star = doc.fields.find((f) => f.type === "github_star");
  const starSignIn = Boolean(star?.signIn && github.signIn);
  const withStar = (given: Answers): Answers => {
    const name = starSignIn ? github.login : givenGithub(doc, given)?.username;
    return star && name ? { ...given, [star.id]: name } : given;
  };

  /** Notes which page is open. With "added" it becomes a new step in the history. */
  function mark(page: number, added = false) {
    keep(pageKey, String(page));
    if (!tracked) return;
    const state = window.history.state;
    // The rest of the state belongs to Next.js, which reloads the page on a step that lacks it.
    if (added) window.history.pushState({ ...state, formPage: page, formFrom: page - 1, formAdded: (Number(state?.formAdded) || 0) + 1 }, "");
    else window.history.replaceState({ ...state, formPage: page }, "");
  }

  // Answers and the page they were on survive a reload and the round trip to GitHub.
  useEffect(() => {
    let page = 0;
    try {
      const saved = kept(draftKey);
      if (saved) {
        const before: Answers = { ...blank(), ...JSON.parse(saved) };
        // Not past a page where something is still missing.
        const pages = toSteps(visibleFields(doc, before));
        const missing = validateAnswers(doc, withStar(before)).errors;
        const open = pages.findIndex((p) => p.fields.some((f) => missing[f.id]));
        page = Math.min(Number(kept(pageKey)) || 0, open < 0 ? pages.length - 1 : open);
        // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage can't be read while server rendering
        setAnswers(before);
        latest.current = before;
        setStepIndex(page);
      }
    } catch {
      // What was kept can't be read, so the form starts empty.
    }
    if ((Number(window.history.state?.formPage) || 0) !== page) mark(page);
    // Only when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);

  // The link's code is noted in this browser, so that coming back later by the plain link still counts for it.
  useEffect(() => {
    if (slug && referral) keepCode(slug, referral);
  }, [slug, referral]);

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
  // What the star check last said is missing, "" when nothing is.
  const starsMissing = useRef("");
  const given = givenGithub(doc, answers);
  const filled = withStar(answers);
  const missing = validateAnswers(doc, filled).errors;
  const ready = !step.fields.some((f) => missing[f.id]);

  /** Shows a page of the form from its top. */
  function show(index: number) {
    setStepIndex(index);
    setMessage("");
    requestAnimationFrame(() => {
      const top = formRef.current?.querySelector<HTMLElement>("[data-step]");
      top?.focus({ preventScroll: true });
      top?.scrollIntoView({ block: "center" });
    });
  }

  // The browser's Back and Forward turn the pages.
  useEffect(() => {
    if (!tracked || done) return;
    const onPop = ({ state }: PopStateEvent) => {
      if (!state) return;
      const page = Number(state.formPage) || 0;
      keep(pageKey, String(page));
      show(page);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  });

  function next() {
    mark(current + 1, true);
    show(current + 1);
  }

  /** Uses the browser's own Back where that leads to the same page, so that the two agree. "popstate" does the rest. */
  function back() {
    if (tracked && window.history.state?.formFrom === current - 1) return window.history.back();
    mark(current - 1);
    show(current - 1);
  }

  function clearError(id: string) {
    const left = Object.fromEntries(Object.entries(errors).filter(([key]) => key !== id));
    if (id in errors && !Object.keys(left).length) setMessage("");
    setErrors(left);
  }

  /** What was said about missing stars under the question follows the newest check, and goes away once they are there. */
  function starsMissingNow(text: string) {
    const before = starsMissing.current;
    starsMissing.current = text;
    if (!star || !before) return;
    if (!text) clearError(star.id);
    else setErrors((now) => (now[star.id] === before ? { ...now, [star.id]: text } : now));
  }

  function setAnswer(id: string, value: AnswerValue) {
    const all = { ...latest.current, [id]: value };
    latest.current = all;
    setAnswers(all);
    clearError(id);
    keep(draftKey, JSON.stringify(all));
  }

  function showErrors(found: Record<string, string>, text: string) {
    setErrors(found);
    setMessage(text);
    const first = doc.fields.find((f) => found[f.id]);
    if (first) {
      const page = Math.max(0, steps.findIndex((s) => s.fields.some((f) => f.id === first.id)));
      if (page !== current) mark(page);
      setStepIndex(page);
      requestAnimationFrame(() => {
        const block = formRef.current?.querySelector<HTMLElement>(`[data-field="${first.id}"]`);
        const typed = block?.querySelector<HTMLElement>("[data-own]");
        (typed ?? block?.querySelector<HTMLElement>("input:not([type=file]), select, textarea, a.pill, button.pill"))?.focus();
      });
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const { errors: found, stored } = validateAnswers(doc, filled);
    if (star && found[star.id] && starSignIn) found[star.id] = "Continue with GitHub to confirm your account.";
    const here = last ? found : Object.fromEntries(Object.entries(found).filter(([id]) => step.fields.some((f) => f.id === id)));
    // The stars are checked for certain when the form is sent. On an earlier page, what the last check said is enough to wait here.
    if (!last && star && starsMissing.current && filled[star.id] && !here[star.id] && step.fields.some((f) => f.id === star.id)) here[star.id] = starsMissing.current;
    if (Object.keys(here).length) return showErrors(here, "Check the highlighted questions.");
    if (!last) return next();
    if (!slug && !example) {
      setErrors({});
      return setMessage("This is a preview, so nothing was sent.");
    }

    if (slug) {
      const website = new FormData(event.currentTarget).get("website");
      setSending(true);
      setMessage("");
      // Without a code in the link, the one from the link they opened earlier counts.
      const res = await api(`/api/f/${slug}`, "POST", { answers: filled, website, ref: referral || keptCode(slug) || undefined, githubProof: github.proof });
      setSending(false);
      if (!res.ok) return showErrors(res.fields, res.error);
    }
    keep(draftKey, null);
    keep(pageKey, null);
    setSent(stored);
    setDone(true);
    // The pages of a form that was sent aren't worth going back through: Back leaves the form again.
    const added = tracked ? Number(window.history.state?.formAdded) || 0 : 0;
    if (added) window.history.go(-added);
  }

  function again() {
    latest.current = blank();
    setAnswers(latest.current);
    setErrors({});
    setSent([]);
    setDone(false);
    mark(0);
    show(0);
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
          {doc.successMessage && <Prose text={doc.successMessage} />}
          {doneLink && doc.doneLink && (
            <a href={doc.doneLink.url} target={embed ? "_blank" : undefined} rel="noreferrer" className={`pill mt-6 ${styles.primary}`}>
              {doc.doneLink.label}
            </a>
          )}
          {sent.length > 0 && (
            <details className={styles.copy}>
              <summary>Your answers</summary>
              <dl>
                {sent.map(({ id, label, type, value }) => (
                  <div key={id}>
                    <dt>{label}</dt>
                    <dd>{type === "upload" && value ? "Sent" : displayAnswer(value) || "No answer"}</dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
          {offersAgain(doc) && (
            <button type="button" className="pill" onClick={again}>
              Submit another response
            </button>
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
            <Prose text={doc.intro} />
          </div>
        )}
        {step.section && (
          <>
            <h2 data-step tabIndex={-1} className={styles.section}>
              <Styled text={step.section.label} />
            </h2>
            {step.section.help && <div className={styles.lead}><Prose text={step.section.help} /></div>}
          </>
        )}
        <div className={styles.fields}>
          {step.fields.map((field) => isBlock(field.type) ? <Content key={field.id} field={field} /> : (
            <FieldBlock
              key={field.id}
              field={field}
              value={answers[field.id]}
              error={errors[field.id]}
              onChange={(v) => setAnswer(field.id, v)}
              slug={slug}
              embed={embed}
              github={github}
              given={field.id === star?.id ? given : null}
              onStarsMissing={starsMissingNow}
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
        {last && doc.note && <p className="mt-5 text-sm italic"><Styled text={doc.note} /></p>}
        <p role="alert" className="mt-5 text-sm text-bad empty:hidden">
          {message}
        </p>
        <div className={styles.actions}>
          {current > 0 && (
            <button type="button" className="pill" disabled={sending} onClick={back}>
              Back
            </button>
          )}
          <button type={submitType} className={`pill ${styles.primary}`} data-quiet={!ready || undefined} disabled={sending}>
            {sending ? "Sending…" : last ? doc.submitLabel : "Next"}
          </button>
          {steps.length > 1 && (
            <p className={styles.progress}>
              Page {current + 1} of {steps.length}
            </p>
          )}
        </div>
      </form>
    </FormSheet>
  );
}

const INPUT_TYPES: Partial<Record<Field["type"], string>> = { email: "email", phone: "tel", url: "url", date: "date", time: "time" };
const PLACEHOLDERS: Partial<Record<Field["type"], string>> = { url: "example.com" };

const AUTOCOMPLETE: [RegExp, string][] = [
  [/^first name$/i, "given-name"],
  [/^(last name|surname)$/i, "family-name"],
  [/^(full |your )?name$/i, "name"],
];

/** Text, a picture or a video between the questions. */
function Content({ field }: { field: Field }) {
  const player = field.type === "video" ? videoPlayer(field.media ?? "") : "";
  if (field.type === "image" && !field.media) return null;
  if (field.type === "video" && !player) return null;
  return (
    <div className={`${styles.wide} ${styles.content}`}>
      {field.label && <h3><Styled text={field.label} /></h3>}
      {field.help && <Prose text={field.help} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- already resized when it was uploaded */}
      {field.type === "image" && <img src={`/api/banners/${field.media}`} alt={plainText(field.label)} />}
      {player && <iframe src={player} title={plainText(field.label) || "Video"} loading="lazy" allowFullScreen />}
    </div>
  );
}

type BlockProps = {
  field: Field;
  value: AnswerValue | undefined;
  error: string | undefined;
  onChange: (value: AnswerValue) => void;
  slug: string | null;
  embed: boolean;
  github: GithubAccess;
  given: GivenGithub;
  referral: string;
  onStarsMissing: (text: string) => void;
};

function FieldBlock({ field, value, error, onChange, slug, embed, github, given, referral, onStarsMissing }: BlockProps) {
  const id = `f-${field.id}`;
  const text = typeof value === "string" ? value : "";
  // Its hint says how to type a username, which someone who already gave theirs doesn't do.
  const hint = given ? "" : field.help;
  const describedBy = [hint && `${id}-help`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  const span = field.half ? "" : styles.wide;
  const label = field.label || "Untitled question";

  const mark = field.required && <span aria-hidden="true"> *</span>;
  const help = hint && (
    <p id={`${id}-help`} className="mb-2 text-sm text-dim">
      <Styled text={field.help} />
    </p>
  );
  const problem = error && (
    <p id={`${id}-error`} className="mt-2 text-sm text-bad">
      {error}
    </p>
  );
  const shared = { id, "aria-invalid": Boolean(error), "aria-describedby": describedBy };

  // The extra choice opens a box for people's own words.
  const { other = "" } = field;
  const own = other ? [value ?? []].flat().find((v): v is string => typeof v === "string" && typedOther(field, v) !== null) : undefined;
  const ownBox = (change: (answer: string) => void) =>
    own !== undefined && (
      <input
        type="text"
        data-own
        className="control"
        aria-label={`${other}: ${plainText(label)}`}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        placeholder="Type your answer"
        maxLength={500}
        value={typedOther(field, own) ?? ""}
        onChange={(e) => change(otherAnswer(other, e.target.value))}
      />
    );

  if (field.type === "radio" || field.type === "checkboxes") {
    const many = field.type === "checkboxes";
    const chosen = Array.isArray(value) ? value : [];
    const without = chosen.filter((v) => v !== own);
    return (
      <fieldset data-field={field.id} className={span} aria-describedby={describedBy}>
        <legend className="mb-2 text-sm font-medium">
          <Styled text={label} />
          {mark}
        </legend>
        {help}
        <div className={styles.choices} data-short={field.options.length + (other ? 1 : 0) > 1 && [...field.options, other].every((o) => o.length <= 24) || undefined}>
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
              <span>
                <Linked text={option} />
              </span>
            </label>
          ))}
          {other && (
            <label className={styles.choice}>
              <input type={many ? "checkbox" : "radio"} name={id} className="tick" checked={own !== undefined} onChange={(e) => onChange(many ? (e.target.checked ? [...without, other] : without) : other)} />
              <span>{other}</span>
            </label>
          )}
        </div>
        {own !== undefined && <div className="mt-2">{ownBox((answer) => onChange(many ? [...without, answer] : answer))}</div>}
        {problem}
      </fieldset>
    );
  }

  if (field.type === "scale" || field.type === "rating") {
    const { values } = scaleOf(field);
    const stars = field.type === "rating";
    return (
      <fieldset data-field={field.id} className={span} aria-describedby={describedBy}>
        <legend className="mb-2 text-sm font-medium">
          <Styled text={label} />
          {mark}
        </legend>
        {help}
        <div className={stars ? styles.stars : styles.scale}>
          {values.map((n) => (
            <label key={n} data-on={stars ? Number(n) <= Number(text) || undefined : undefined}>
              <input type="radio" name={id} className="sr-only" aria-label={stars ? `${n} of ${values.length} stars` : undefined} checked={text === n} onChange={() => onChange(n)} />
              {stars ? <Star size={28} strokeWidth={1.5} aria-hidden="true" /> : n}
            </label>
          ))}
        </div>
        {!stars && (field.minLabel || field.maxLabel) && (
          <p className="mt-2 flex justify-between gap-4 text-sm text-dim">
            <span>{field.minLabel}</span>
            <span className="text-right">{field.maxLabel}</span>
          </p>
        )}
        {problem}
      </fieldset>
    );
  }

  if (isGrid(field.type)) {
    const many = field.type === "grid_checkbox";
    const chosen = Array.isArray(value) ? value : [];
    const rows = field.rows ?? [];
    return (
      <fieldset data-field={field.id} className={`${span} min-w-0`} aria-describedby={describedBy}>
        <legend className="mb-2 text-sm font-medium">
          <Styled text={label} />
          {mark}
        </legend>
        {help}
        <div className={styles.gridBox}>
          <table className={styles.grid}>
            <thead>
              <tr>
                <td />
                {field.options.map((column) => (
                  <th key={column} scope="col">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={row}>
                  <th scope="row">{row}</th>
                  {field.options.map((column) => {
                    const key = gridKey(row, column);
                    const others = many ? chosen.filter((v) => v !== key) : chosen.filter((v) => !field.options.some((c) => v === gridKey(row, c)));
                    return (
                      <td key={column}>
                        <label>
                          <input
                            type={many ? "checkbox" : "radio"}
                            name={`${id}-${i}`}
                            className="tick"
                            aria-label={key}
                            checked={chosen.includes(key)}
                            onChange={(e) => onChange(e.target.checked ? [...others, key] : others)}
                          />
                        </label>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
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
            <Styled text={label} />
            {mark}
          </span>
        </label>
        {field.help && (
          <p id={`${id}-help`} className="mt-2 text-sm text-dim">
            <Styled text={field.help} />
          </p>
        )}
        {problem}
      </div>
    );
  }

  let control: ReactNode;
  if (field.type === "github_star") {
    control = <GithubStar field={field} value={text} onChange={onChange} slug={slug} github={github} given={given} referral={referral} embed={embed} onMissing={onStarsMissing} inputProps={shared} />;
  } else if (field.type === "referral_code") {
    control = <ReferralCode value={text} onChange={onChange} slug={slug} inputProps={shared} />;
  } else if (field.type === "profile") {
    const site = siteOf(field);
    control = (
      // A label, so a click on the start of the address lands in the box.
      <label className={`control ${styles.handle}`}>
        <span>{PROFILE_SITES[site].prefix}</span>
        <input
          {...shared}
          value={text}
          placeholder="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          // A link typed or pasted in becomes its username, as soon as it has one.
          onChange={(e) => onChange((e.target.value.includes("/") && parseProfile(site, e.target.value)) || e.target.value.replace(/^\s*@/, ""))}
        />
      </label>
    );
  } else if (field.type === "upload") {
    control = <PictureAnswer fieldId={field.id} name={plainText(label)} value={text} onChange={onChange} slug={slug} original={field.original} inputProps={shared} />;
  } else if (field.type === "long_text") {
    control = <textarea {...shared} rows={5} className="control" value={text} onChange={(e) => onChange(e.target.value)} />;
  } else if (field.type === "select") {
    control = (
      <div className="grid gap-2">
        <select {...shared} className="control" value={own === undefined ? text : other} onChange={(e) => onChange(e.target.value)}>
          <option value="" disabled={field.required}>
            Select an option
          </option>
          {[...field.options, ...(other ? [other] : [])].map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
        {ownBox(onChange)}
      </div>
    );
  } else {
    control = (
      <input
        {...shared}
        type={INPUT_TYPES[field.type] ?? "text"}
        inputMode={field.type === "number" ? "decimal" : undefined}
        autoComplete={
          field.type === "email" ? "email" : field.type === "phone" ? "tel" : AUTOCOMPLETE.find(([r]) => r.test(plainText(label)))?.[1]
        }
        className="control"
        placeholder={PLACEHOLDERS[field.type]}
        value={text}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }

  return (
    <div data-field={field.id} className={`${span} flex flex-col`}>
      <label htmlFor={id} className="mb-2 text-sm font-medium">
        <Styled text={label} />
        {mark}
      </label>
      {help}
      <div className="mt-auto">{control}</div>
      {problem}
    </div>
  );
}
