"use client";

import { useLinkStatus } from "next/link";

/** Goes inside a link, and marks it from the press until its page is there. Styles can then show at once that it was pressed. */
export function Going() {
  const { pending } = useLinkStatus();
  return <i hidden data-going={pending || undefined} />;
}
