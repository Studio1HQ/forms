"use client";

import { ArrowUpRight, CircleAlert, CircleCheck, LoaderCircle, Star } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { api } from "@/lib/client";
import { parseGithubUser, type Field } from "@/lib/form";
import styles from "./form.module.css";

/** "proof" is set after signing in from inside another site, where our cookie is blocked. */
export type GithubAccess = { signIn: boolean; login: string | null; proof?: string };

type Props = {
  field: Field;
  value: string;
  onChange: (value: string) => void;
  slug: string | null;
  github: GithubAccess;
  referral: string;
  embed: boolean;
  inputProps: { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined };
};

/** "error" is ours: the check itself didn't run. */
type Result = "starred" | "not_starred" | "no_user" | "unavailable" | "error";

/** What someone types on the way to a link. It is a link being typed, not a username to look up. */
const LINK_STARTS = ["https://github.com/", "https://www.github.com/", "http://github.com/", "www.github.com/", "github.com/"];

/** After typing stops for this long, the username is checked. */
const PAUSE_MS = 700;
/** GitHub can take a moment to list a new star, so someone who comes back is checked twice, this far apart. */
const SECOND_LOOK_MS = 3000;

export function GithubStar({ field, value, onChange, slug, github, referral, embed, inputProps }: Props) {
  // The username being checked, and the newest check, which is the only one whose answer is shown.
  const [checking, setChecking] = useState("");
  const newest = useRef(0);
  const [outcome, setOutcome] = useState<{ username: string; result: Result; text: string } | null>(null);
  // Signing in is for questions that ask for it. Everyone else types a username, whose stars are public.
  const signIn = github.signIn && Boolean(field.signIn);
  const typed = value.trim();
  const username = signIn ? (github.login ?? "") : parseGithubUser(typed);
  const current = outcome?.username === username ? outcome : null;
  const repo = field.repo;
  // Previews and forms without a repository have nothing to check.
  const live = Boolean(slug && repo);
  const busy = Boolean(username) && checking === username;

  async function check(name: string) {
    const run = ++newest.current;
    setChecking(name);
    // Someone just told "not starred" has a new star at the top of their list, so the server reads only the top.
    const again = outcome?.username === name && outcome.result === "not_starred";
    const res = await api<{ result: Result; message: string }>(`/api/f/${slug}/github`, "POST", { username: name, proof: github.proof, again });
    // Someone who kept typing gets the answer for what is in the box now.
    if (run !== newest.current) return null;
    const result = res.ok ? res.data.result : "error";
    setChecking("");
    setOutcome({ username: name, result, text: res.ok ? res.data.message : res.error });
    return result;
  }
  const checkFromEffect = useEffectEvent((name: string) => (checking === name ? null : check(name)));

  // Nobody has to press Check: a signed-in account is checked at once, a typed username when the typing pauses.
  const known = Boolean(current);
  const typingLink = !signIn && LINK_STARTS.some((start) => start.startsWith(typed.toLowerCase()));
  useEffect(() => {
    if (!live || !username || known || typingLink) return;
    const timer = setTimeout(() => checkFromEffect(username), signIn ? 0 : PAUSE_MS);
    return () => clearTimeout(timer);
  }, [live, username, known, typingLink, signIn]);

  // Someone told "not starred" goes to GitHub to star. When they come back, the check runs by itself.
  const waiting = live && current?.result === "not_starred";
  useEffect(() => {
    if (!waiting) return;
    let looking = false;
    let gone = false;
    async function cameBack() {
      if (document.visibilityState !== "visible" || looking) return;
      looking = true;
      if ((await checkFromEffect(username)) === "not_starred") {
        await new Promise((done) => setTimeout(done, SECOND_LOOK_MS));
        if (!gone) await checkFromEffect(username);
      }
      looking = false;
    }
    document.addEventListener("visibilitychange", cameBack);
    window.addEventListener("focus", cameBack);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", cameBack);
      window.removeEventListener("focus", cameBack);
    };
  }, [waiting, username]);

  const repoUrl = `https://github.com/${repo}`;
  const repoLink = (
    <a className="text-link break-words" href={repoUrl} target="_blank" rel="noreferrer">
      {repo}
    </a>
  );
  const signInUrl = slug ? `/api/github/start?form=${slug}${referral && `&ref=${referral}`}` : undefined;
  const canCheck = live && Boolean(username) && !busy;

  return (
    <div className="space-y-3">
      {signIn ? (
        github.login ? (
          <p className="text-sm">
            Signed in to GitHub as <strong className="font-medium">{github.login}</strong>
          </p>
        ) : (
          <a
            id={inputProps.id}
            aria-describedby={inputProps["aria-describedby"]}
            className="pill"
            href={signInUrl}
            onClick={(e) => {
              if (!embed || !signInUrl) return;
              // GitHub can't open inside another site, so it gets its own small window. FormView hears the answer.
              e.preventDefault();
              window.open(`${signInUrl}&popup`, "one-forms-github", "popup,width=560,height=720");
            }}
          >
            Continue with GitHub
          </a>
        )
      ) : (
        // A label, so a click on "github.com/" lands in the box.
        <label className={`control ${styles.handle}`}>
          <span>github.com/</span>
          <input
            {...inputProps}
            value={value}
            placeholder="username"
            // A link typed or dropped in becomes its username, as soon as it has one.
            onChange={(e) => onChange((e.target.value.includes("/") && parseGithubUser(e.target.value)) || e.target.value.replace(/^\s*@/, ""))}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData("text");
              const name = /github\.com\//i.test(pasted) && parseGithubUser(pasted);
              if (!name) return;
              // A pasted link is complete, so it is checked without waiting.
              e.preventDefault();
              onChange(name);
              if (live) check(name);
            }}
            onBlur={() => {
              if (canCheck && !current) check(username);
            }}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required={field.required}
          />
        </label>
      )}
      <div className={styles.task} data-result={busy ? undefined : current?.result}>
        {busy ? (
          <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
        ) : current?.result === "starred" ? (
          <CircleCheck size={18} aria-hidden="true" />
        ) : current && current.result !== "not_starred" ? (
          <CircleAlert size={18} aria-hidden="true" />
        ) : (
          <Star size={18} aria-hidden="true" />
        )}
        <p role="status">
          {!repo ? (
            "No repository chosen yet."
          ) : busy ? (
            `Checking ${username}’s stars…`
          ) : current ? (
            current.text
          ) : !slug && username ? (
            "Checks run on the published form."
          ) : (
            <>
              Star {repoLink} on GitHub. {signIn ? "We check it once you’re signed in." : "We check it as soon as you enter your username or profile link."}
            </>
          )}
        </p>
        {canCheck && current?.result !== "starred" && (
          <div className={styles.taskActions}>
            {current?.result === "not_starred" && (
              <a className="pill pill-solid" href={repoUrl} target="_blank" rel="noreferrer">
                Star on GitHub
                <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            )}
            <button type="button" className="pill" onClick={() => check(username)}>
              {current ? "Check again" : "Check star"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
