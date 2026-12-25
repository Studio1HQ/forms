"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-24">
      <h1 className="display text-5xl">This page didn&apos;t load</h1>
      <p className="mt-6">Something went wrong on our side. Your forms and responses are safe. Try again in a moment.</p>
      <button type="button" className="pill pill-solid mt-8" onClick={() => retry()}>
        Try again
      </button>
    </main>
  );
}
