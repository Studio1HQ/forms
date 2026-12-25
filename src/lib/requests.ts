import type { Plan } from "./plans";
import { PLANS, planOf } from "./plans";

/** What people can ask Studio1 for. "setup" ones are work done for them, so each plan includes a number a month. */
export const REQUEST_KINDS = [
  { id: "form", label: "Build a form for me", setup: true },
  { id: "design", label: "Match a form to my brand", setup: true },
  { id: "embed", label: "Add a form to my website", setup: true },
  { id: "connect", label: "Connect another tool", setup: true },
  { id: "feature", label: "Suggest a feature", setup: false },
  { id: "question", label: "Ask a question", setup: false },
] as const;

export type RequestKind = (typeof REQUEST_KINDS)[number]["id"];
export const KIND_IDS = REQUEST_KINDS.map((kind) => kind.id) as [RequestKind, ...RequestKind[]];
export const SETUP_IDS: RequestKind[] = REQUEST_KINDS.filter((kind) => kind.setup).map((kind) => kind.id);
export const kindLabel = (id: string) => REQUEST_KINDS.find((kind) => kind.id === id)?.label ?? id;

export const STATUSES = { open: "Received", doing: "In progress", done: "Done" } as const;
export type RequestStatus = keyof typeof STATUSES;

/** Months are counted in UTC. */
export const monthStart = (now = new Date()) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

export const FIRST_WITH_SETUP: Plan = PLANS.find((plan) => plan.setups > 0)!;

/** Unfinished work first, then bigger plans, then whoever has waited longest. */
export function byUrgency<T extends { status: RequestStatus; plan: string; createdAt: Date }>(a: T, b: T) {
  const rank = (plan: string) => PLANS.findIndex((p) => p.id === planOf(plan).id);
  return Number(a.status === "done") - Number(b.status === "done") || rank(b.plan) - rank(a.plan) || a.createdAt.getTime() - b.createdAt.getTime();
}
