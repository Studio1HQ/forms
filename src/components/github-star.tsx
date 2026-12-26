"use client";

import { ArrowUpRight, CircleAlert, CircleCheck, LoaderCircle, RefreshCw, Star } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { api } from "@/lib/client";
import { parseGithubUser, reposOf, starTargets, starVia, type Field } from "@/lib/form";
import { plainText } from "@/lib/links";
import styles from "./form.module.css";

/** "proof" is set after signing in from inside another site, where our cookie is blocked. */
export type GithubAccess = { signIn: boolean; login: string | null; proof?: string };

/** The account from an earlier question of the form, and that question. */
export type GivenGithub = { username: string; from: Field } | null;

type Props = {
  field: Field;
  value: string;
  onChange: (value: string) => void;
  slug: string | null;
  github: GithubAccess;
  given: GivenGithub;
  referral: string;
  embed: boolean;
  /** Told what is missing, in words, each time a check says the stars aren't there. "" once they are, or when it isn't known. */
  onMissing?: (text: string) => void;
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

export function GithubStar({ field, value, onChange, slug, github, given, referral, embed, onMissing, inputProps }: Props) {
  // The username being checked, and the newest check, which is the only one whose answer is shown.
  const [checking, setChecking] = useState("");
  const newest = useRef(0);
  const [outcome, setOutcome] = useState<{ username: string; result: Result; text: string; starred: string[] } | null>(null);
  // Signing in is for questions that ask for it. For everyone else the username is enough, since its stars are public:
  // the one they gave earlier in the form, or the one they type here.
  const signIn = github.signIn && Boolean(field.signIn);
  const typed = value.trim();
  const username = signIn ? (github.login ?? "") : (given?.username ?? parseGithubUser(typed));
  const current = outcome?.username === username ? outcome : null;
  const repos = reposOf(field);
  const repo = field.repo;
  // Previews and forms without a repository have nothing to check.
  const live = Boolean(slug && repo);
  const busy = Boolean(username) && checking === username;

  async function check(name: string) {
    const run = ++newest.current;
    setChecking(name);
    // Someone just told "not starred" has a new star at the top of their list, so the server reads only the top.
    // What was starred a moment ago still is, so only the rest is looked for.
    const again = outcome?.username === name && outcome.result === "not_starred";
    const starred = again ? outcome.starred : [];
    const res = await api<{ result: Result; message: string; repos: { repo: string; result: Result }[] }>(`/api/f/${slug}/github`, "POST", { username: name, proof: github.proof, again, starred });
    // Someone who kept typing gets the answer for what is in the box now.
    if (run !== newest.current) return null;
    const result = res.ok ? res.data.result : "error";
    setChecking("");
    setOutcome({ username: name, result, text: res.ok ? res.data.message : res.error, starred: res.ok ? res.data.repos.filter((r) => r.result === "starred").map((r) => r.repo) : starred });
    return result;
  }
  const checkFromEffect = useEffectEvent((name: string) => (checking === name ? null : check(name)));

  // Nobody has to press Check: a signed-in account is checked at once, a typed username when the typing pauses.
  const known = Boolean(current);
  const pause = signIn || given ? 0 : PAUSE_MS;
  const typingLink = !signIn && !given && LINK_STARTS.some((start) => start.startsWith(typed.toLowerCase()));
  useEffect(() => {
    if (!live || !username || known || typingLink) return;
    const timer = setTimeout(() => checkFromEffect(username), pause);
    return () => clearTimeout(timer);
  }, [live, username, known, typingLink, pause]);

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

  // The form uses this to keep people on this page until the stars are there.
  const left = repos.filter((name) => !current?.starred.includes(name));
  const leftNames = left.length === 1 ? left[0] : left.length === 2 ? "both" : `all ${left.length}`;
  const missing = current?.result === "not_starred" ? `Star ${leftNames} to continue.` : current?.result === "no_user" ? current.text : "";
  const tellMissing = useEffectEvent((text: string) => onMissing?.(text));
  useEffect(() => tellMissing(missing), [missing]);

  const several = repos.length > 1;
  // The form's owner can send people through a link of their own, to count who went to star. Only the button
  // does, and it says where it goes: a button that names GitHub must not lead somewhere else unseen.
  const targets = starTargets(field);
  // With pictures, each repository is a card: its picture, then whether it is starred. What is said about them all comes after.
  const pictured = targets.some((target) => target.picture);
  const listed = several || pictured;
  const hrefOf = (name: string) => targets.find((target) => target.repo === name)?.href ?? `https://github.com/${name}`;
  const viaOf = (name: string) => starVia(hrefOf(name), name);
  const linkTo = (name: string) => (
    <a className="text-link break-words" href={`https://github.com/${name}`} target="_blank" rel="noreferrer">
      {name}
    </a>
  );
  const starButton = (name: string) => (
    <span className={styles.starLink}>
      <a className="pill pill-solid" href={hrefOf(name)} target="_blank" rel="noreferrer">
        Star on GitHub
        <ArrowUpRight size={16} aria-hidden="true" />
      </a>
      {viaOf(name) && <span>via {viaOf(name)}</span>}
    </span>
  );
  // With a link of the owner's, the button is the one way to the repository, so every click goes through it.
  // It is there from the start, since the name beside it is only text.
  const nameOf = (name: string) => (viaOf(name) ? <span className="break-words">{name}</span> : linkTo(name));
  // Once the stars were read, each repository is known to be starred or not.
  const read = current?.result === "starred" || current?.result === "not_starred";
  const signInUrl = slug ? `/api/github/start?form=${slug}${referral && `&ref=${referral}`}` : undefined;
  const canCheck = live && Boolean(username) && !busy;
  // While it checks again, the message stays, so the button under it doesn't move.
  const rechecking = busy && Boolean(current);
  const offerCheck = (canCheck || rechecking) && current?.result !== "starred";
  // One repository without a picture has its button under the message: once it is known not to be starred, or from the start with a link of the owner's.
  const offerStar = !listed && Boolean(repo) && (!busy || rechecking) && (current ? current.result === "not_starred" : Boolean(viaOf(repo)));
  const said = pictured && current?.result === "not_starred" ? `Star ${leftNames} on GitHub, then press Recheck.` : current?.text;
  const list = listed && (
    <ul className={styles.repos}>
      {targets.map(({ repo: name, picture }) => {
        const starred = read && current.starred.includes(name);
        const canStar = pictured || ((read || viaOf(name)) && (!busy || rechecking));
        return (
          <li key={name} data-starred={starred || undefined}>
            {/* eslint-disable-next-line @next/next/no-img-element -- already resized when it was uploaded */}
            {picture && <img src={`/api/banners/${picture}`} alt="" />}
            {starred ? <CircleCheck size={16} aria-hidden="true" /> : <Star size={16} aria-hidden="true" />}
            <span>
              {nameOf(name)}
              {pictured && read ? <span className={styles.state}>{starred ? "Starred" : "Not starred yet"}</span> : starred && <span className="sr-only"> is starred</span>}
            </span>
            {canStar && !starred && starButton(name)}
          </li>
        );
      })}
    </ul>
  );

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
      ) : given ? (
        <p id={inputProps.id} aria-describedby={inputProps["aria-describedby"]} className="text-sm">
          Your GitHub account is <strong className="font-medium">{given.username}</strong>, from your answer to “{plainText(given.from.label) || "GitHub profile"}”. To use another account, change that answer.
        </p>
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
      <div className={styles.task} data-result={busy ? undefined : current?.result} data-pictured={pictured || undefined}>
        {pictured && list}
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
          ) : busy && !rechecking ? (
            `Checking ${username}’s stars…`
          ) : current ? (
            said
          ) : !slug && username ? (
            "Checks run on the published form."
          ) : (
            <>
              Star {several ? "these repositories" : nameOf(repo)} on GitHub.{" "}
              {signIn ? `We check ${several ? "them" : "it"} once you’re signed in.` : `We check ${several ? "them" : "it"} as soon as you enter your username or profile link.`}
            </>
          )}
        </p>
        {!pictured && list}
        {(offerStar || offerCheck) && (
          <div className={styles.taskActions}>
            {offerStar && starButton(repo)}
            {offerCheck && (
              <button type="button" className="pill" aria-disabled={rechecking || undefined} onClick={() => !rechecking && check(username)}>
                {current && <RefreshCw size={16} className={rechecking ? "animate-spin" : undefined} aria-hidden="true" />}
                {current ? (rechecking ? "Checking…" : "Recheck") : several ? "Check stars" : "Check star"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
