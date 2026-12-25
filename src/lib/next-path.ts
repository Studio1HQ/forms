/** Pages someone can be sent back to after logging in. Only these, so a link can't send people to another site. */
export function knownNext(wanted: unknown) {
  return typeof wanted === "string" && /^(mcp|join\/[0-9a-f-]{36})$/.test(wanted) ? wanted : undefined;
}

export const nextPath = (next: unknown) => `/${knownNext(next) ?? "dashboard"}`;
