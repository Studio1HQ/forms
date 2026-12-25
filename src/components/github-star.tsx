"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import type { Field } from "@/lib/form";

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

export function GithubStar({ field, value, onChange, slug, github, referral, embed, inputProps }: Props) {
  const [checking, setChecking] = useState(false);
  const [outcome, setOutcome] = useState<{ good: boolean; text: string; username: string } | null>(null);
  // Signing in is for questions that ask for it. Everyone else types a username, whose stars are public.
  const signIn = github.signIn && Boolean(field.signIn);
  const username = signIn ? (github.login ?? "") : value.trim().replace(/^@/, "");
  const current = outcome?.username === username ? outcome : null;

  async function check() {
    if (!slug) {
      setOutcome({ good: true, username, text: "Checks run on the published form." });
      return;
    }
    setChecking(true);
    const res = await api<{ result: string; message: string }>(`/api/f/${slug}/github`, "POST", { username, proof: github.proof });
    setChecking(false);
    setOutcome(
      res.ok
        ? { good: res.data.result === "starred", text: res.data.message, username }
        : { good: false, text: res.error, username },
    );
  }

  const signInUrl = slug ? `/api/github/start?form=${slug}${referral && `&ref=${referral}`}` : undefined;
  const checkButton = (
    <button type="button" className="pill min-h-10" onClick={check} disabled={!username || checking}>
      {checking ? "Checking…" : "Check star"}
    </button>
  );

  return (
    <div className="space-y-3">
      <p className="text-sm">
        {field.repo ? (
          <>
            <span className="text-dim">Repository to star: </span>
            <a className="text-link break-words" href={`https://github.com/${field.repo}`} target="_blank" rel="noreferrer">
              {field.repo}
            </a>
          </>
        ) : (
          <span className="text-dim">No repository chosen yet.</span>
        )}
      </p>
      {signIn ? (
        github.login ? (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span>
              Signed in to GitHub as <strong className="font-medium">{github.login}</strong>
            </span>
            {checkButton}
          </div>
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
        <div className="flex gap-3">
          <input
            {...inputProps}
            className="control"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            required={field.required}
          />
          {checkButton}
        </div>
      )}
      <p role="status" className={`text-sm empty:hidden ${current?.good ? "text-good" : "text-bad"}`}>
        {current?.text}
      </p>
    </div>
  );
}
