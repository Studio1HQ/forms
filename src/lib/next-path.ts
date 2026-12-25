/** Where to go after logging in. Only known pages, so a link can't send people to another site. */
export const nextPath = (next: unknown) => (next === "mcp" ? "/mcp" : "/dashboard");
