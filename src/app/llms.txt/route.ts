import { JOIN } from "@/lib/access";
import { DESCRIPTION, FAQ, siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

/** A plain summary for AI assistants. See https://llmstxt.org */
export function GET() {
  const text = `# One Forms

> ${DESCRIPTION}

${FAQ.map(({ q, a }) => `## ${q}\n\n${a}`).join("\n\n")}

## Links

- [Home](${siteUrl}/): describe a form and create it
- [Docs](${siteUrl}/docs): every feature, embedding and MCP setup
- [Assets](${siteUrl}/assets): the One Forms logo as PNG files
- [Privacy Policy](${siteUrl}/privacy)
- [Terms of Service](${siteUrl}/terms)
- [${JOIN.label}](${siteUrl}${JOIN.path}): get an account
- [Studio1](https://www.studio1hq.com): the company that makes One Forms
`;
  return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
