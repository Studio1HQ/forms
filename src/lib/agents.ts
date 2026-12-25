export type Agent = {
  id: string;
  name: string;
  /** The logo is a single colour, stored in white for dark backgrounds. */
  mono?: boolean;
  /** There is a colour version too, for light backgrounds, in "<id>-color.svg". */
  color?: boolean;
  where: string;
  setup: (url: string, key: string) => string;
};

const json = (value: unknown) => JSON.stringify(value, null, 2);
const bearer = (key: string) => ({ Authorization: `Bearer ${key}` });

/** How each coding agent adds a remote MCP server. Logos are in public/agents. */
export const AGENTS: Agent[] = [
  {
    id: "claude-code",
    name: "Claude Code",
    where: "Run this in your terminal.",
    setup: (url, key) => `claude mcp add --transport http one-forms ${url} --header "Authorization: Bearer ${key}"`,
  },
  {
    id: "codex",
    name: "Codex",
    mono: true,
    color: true,
    where: "Add this to ~/.codex/config.toml, then restart Codex.",
    setup: (url, key) => `[mcp_servers.one-forms]\nurl = "${url}"\nhttp_headers = { "Authorization" = "Bearer ${key}" }`,
  },
  {
    id: "cursor",
    name: "Cursor",
    mono: true,
    where: "Add this to ~/.cursor/mcp.json.",
    setup: (url, key) => json({ mcpServers: { "one-forms": { url, headers: bearer(key) } } }),
  },
  {
    id: "copilot",
    name: "GitHub Copilot",
    mono: true,
    color: true,
    where: "In VS Code, run “MCP: Open User Configuration” and add this.",
    setup: (url, key) => json({ servers: { "one-forms": { type: "http", url, headers: bearer(key) } } }),
  },
  {
    id: "gemini-cli",
    name: "Gemini CLI",
    where: "Run this in your terminal.",
    setup: (url, key) => `gemini mcp add --transport http --header "Authorization: Bearer ${key}" one-forms ${url}`,
  },
];

/** The logo for a light background. Cursor's has one colour, so it stays white and needs a dark tile. */
export const lightLogo = ({ id, color }: Agent) => `/agents/${id}${color ? "-color" : ""}.svg`;
