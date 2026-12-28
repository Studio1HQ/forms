"use client";

import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** What was noted since the page was opened, for browsers that block storage. */
const noted = new Set<string>();

/** Notes something on this device, such as that a tip was closed. */
export function remember(key: string) {
  noted.add(key);
  try {
    localStorage.setItem(key, "1");
  } catch {}
  listeners.forEach((listener) => listener());
}

function isRemembered(key: string) {
  if (noted.has(key)) return true;
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

/** Whether "key" was noted on this device, and a way to note it. The server can't know, so it takes "unknown". */
export function useRemembered(key: string, unknown = true): [boolean, () => void] {
  return [useSyncExternalStore(subscribe, () => isRemembered(key), () => unknown), () => remember(key)];
}

/** Noted when someone copies a form's link, its QR code or its embed code. */
export const SHARED = "shared-a-form";
