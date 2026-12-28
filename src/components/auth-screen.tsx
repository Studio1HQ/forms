"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { authClient, settle } from "@/lib/auth-client";
import { api } from "@/lib/client";
import { nextPath } from "@/lib/next-path";
import { PENDING } from "@/lib/pending";
import { useSubmitType } from "@/lib/use-ready";
import { AuthCard } from "./auth-card";
import styles from "./glow.module.css";

type Provider = "google" | "github";
type Mode = "login" | "signup";

const TITLES: Record<Mode, string> = { login: "Welcome back", signup: "Create your account" };
const ACTIONS: Record<Mode, string> = { login: "Log in", signup: "Create account" };

const never = () => () => {};
/** Whether they typed what they need on the home page. It is still there once they are logged in. */
const hasIdea = () => {
  try {
    return Boolean(sessionStorage.getItem(PENDING)?.trim());
  } catch {
    return false;
  }
};

/** The card for logging in and signing up. */
export function AuthScreen({
  initialMode,
  invite,
  next,
  providers,
  emailExample,
  problem = "",
  canReset = false,
  requestPath,
}: {
  initialMode: Mode;
  /** The code from the team's sign-up link. */
  invite?: string;
  /** From knownNext(). */
  next?: string;
  /** Which of Google and GitHub to show. */
  providers: Provider[];
  emailExample?: string;
  /** Why the last sign-in failed. */
  problem?: string;
  /** Whether a link to choose a new password can be emailed. */
  canReset?: boolean;
  /** While only members can enter: where everyone else can ask to be told when that changes. */
  requestPath?: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState(initialMode);
  const [error, setError] = useState(problem);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const signup = mode === "signup";
  const submitType = useSubmitType();
  const idea = useSyncExternalStore(never, hasIdea, () => false);

  function switchTo(to: Mode) {
    setMode(to);
    setError("");
    setFields({});
    const query = new URLSearchParams({ ...(next && { next }), ...(to === "signup" && invite && { invite }) });
    window.history.replaceState(null, "", `/${to}${query.size ? `?${query}` : ""}`);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    setFields({});
    const { name = "", email, password } = data as Record<string, string>;
    const res =
      process.env.NODE_ENV === "development"
        ? await api("/api/auth/open-login", "POST", data)
        : signup
          ? await settle(authClient.signUp.email({ name, email, password, invite } as Parameters<typeof authClient.signUp.email>[0]))
          : await settle(authClient.signIn.email({ email, password }));
    if (res.ok) {
      router.push(nextPath(next));
      router.refresh();
      return;
    }
    setBusy(false);
    setFields(res.fields);
    setError(Object.keys(res.fields).length ? "" : res.error);
  }

  async function withProvider(provider: Provider) {
    setBusy(true);
    setError("");
    setFields({});
    const query = next ? `?next=${encodeURIComponent(next)}` : "";
    // Better Auth opens the provider's page itself.
    const res = await settle(authClient.signIn.social({ provider, callbackURL: nextPath(next), errorCallbackURL: `/login${query}` }));
    if (res.ok) return;
    setBusy(false);
    setError(res.error);
  }

  const inputs = [
    ...(signup ? [{ name: "name", label: "Name", type: "text", autoComplete: "name" }] : []),
    { name: "email", label: "Email", type: "email", autoComplete: "email", placeholder: emailExample },
    { name: "password", label: "Password", type: "password", autoComplete: signup ? "new-password" : "current-password" },
  ];

  return (
    <AuthCard title={TITLES[mode]}>
      <div className={styles.switch} role="group" aria-label="Log in or sign up">
        <button type="button" aria-pressed={!signup} onClick={() => switchTo("login")}>
          Log in
        </button>
        <button type="button" aria-pressed={signup} onClick={() => switchTo("signup")}>
          Sign up
        </button>
      </div>
      {idea && <p className={styles.notice}>Your idea is saved. It will be waiting on your dashboard.</p>}
      {requestPath && (signup || error || fields.email) && (
        <p className={styles.notice}>
          One Forms is open to Studio1 members for now. Not a member?{" "}
          <Link href={requestPath} className="underline underline-offset-4">
            Register interest
          </Link>
        </p>
      )}
      {providers.length > 0 && (
        <div className={styles.social} role="group" aria-label={signup ? "Sign up with" : "Log in with"}>
          {providers.includes("google") && (
            <button type="button" disabled={busy} onClick={() => withProvider("google")}>
              <svg width="17" height="17" viewBox="0 0 48 48" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"
                />
                <path
                  fill="#4285F4"
                  d="M46.980 24.550c0-1.570-.150-3.090-.380-4.550H24v9.020h12.940c-.580 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.530 28.590c-.480-1.450-.760-2.990-.760-4.590s.270-3.140.760-4.590l-7.980-6.190C.920 16.460 0 20.120 0 24c0 3.880.920 7.540 2.560 10.780l7.970-6.190z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"
                />
              </svg>
              Google
            </button>
          )}
          {providers.includes("github") && (
            <button type="button" disabled={busy} onClick={() => withProvider("github")}>
              <svg width="17" height="17" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <path d="M8 0C3.580 0 0 3.580 0 8c0 3.540 2.290 6.530 5.470 7.590.400.070.550-.170.550-.380 0-.190-.010-.820-.010-1.490-2.010.370-2.530-.490-2.690-.940-.090-.230-.480-.940-.820-1.130-.280-.150-.680-.520-.010-.530.630-.010 1.080.580 1.230.820.720 1.210 1.870.870 2.330.660.070-.520.280-.870.510-1.070-1.780-.200-3.640-.890-3.640-3.950 0-.870.310-1.590.820-2.150-.080-.200-.360-1.020.080-2.120 0 0 .670-.210 2.200.820.640-.180 1.320-.270 2-.270s1.360.090 2 .270c1.530-1.040 2.200-.820 2.200-.820.440 1.100.160 1.920.080 2.120.510.560.820 1.270.820 2.150 0 3.070-1.870 3.750-3.650 3.950.290.250.540.730.540 1.480 0 1.070-.010 1.930-.010 2.200 0 .210.150.460.550.380A8.010 8.010 0 0 0 16 8c0-4.420-3.580-8-8-8z" />
              </svg>
              GitHub
            </button>
          )}
        </div>
      )}
      {providers.length > 0 && <p className={styles.or}>or with email</p>}
      {/* "post" keeps the password out of the address bar if someone submits before the page has loaded. */}
      <form method="post" onSubmit={submit} noValidate>
        {inputs.map(({ label, ...input }) => {
          const problem = fields[input.name];
          const hint = process.env.NODE_ENV === "production" && signup && input.name === "password" ? "At least 10 characters" : "";
          return (
            <div key={input.name}>
              <label htmlFor={input.name}>
                {label}
                <span id={`${input.name}-info`} data-problem={Boolean(problem)}>
                  {problem ?? hint}
                </span>
              </label>
              <input {...input} id={input.name} aria-invalid={Boolean(problem)} aria-describedby={`${input.name}-info`} />
            </div>
          );
        })}
        <p role="alert">{error}</p>
        <button type={submitType} disabled={busy}>{busy ? "One moment…" : ACTIONS[mode]}</button>
      </form>
      {!signup && canReset && (
        <p className={styles.cardNote}>
          <Link href="/forgot-password" className="underline underline-offset-4">
            Forgot your password?
          </Link>
        </p>
      )}
    </AuthCard>
  );
}
