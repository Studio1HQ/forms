import { AGENTS } from "./agents";

/** Public address, for canonical links, the sitemap and link previews. */
export const siteUrl = (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");

export const CONTACT = "contact@studio1hq.com";

export const TITLE = "One Forms: AI form maker for hackathons and events";
export const DESCRIPTION =
  "Describe the form you need and get one you can edit, share and collect responses with. Has sections, GitHub star checks and referral codes. By Studio1.";

const agents = new Intl.ListFormat("en").format(AGENTS.map((agent) => agent.name));

/** Used by the docs, its structured data and llms.txt, so all three always say the same. */
export const FAQ = [
  {
    q: "What is One Forms?",
    a: "One Forms is an AI form maker by Studio1. You describe the form you need, start from the template that fits, and change it by hand or with AI. It checks people's answers and stores the responses. It is built for hackathon registration, event sign-ups, surveys and applications.",
  },
  {
    q: "How do I make a form with AI?",
    a: "Log in and describe the form. Choose a template that fits, or let the AI write the form if none does. Then tell it what to add or change. It updates the questions, and you can undo it. Publish the form and share its link.",
  },
  {
    q: "Can I make a hackathon registration form?",
    a: "Yes. Start from the hackathon registration template. You can split the form into sections such as about you, your team and your project, and add a GitHub star check and a referral code question.",
  },
  {
    q: "How does the GitHub star check work?",
    a: "Add a GitHub star question and name a repository. When someone enters their GitHub username, One Forms looks up their public stars and accepts the answer only if they have starred that repository.",
  },
  {
    q: "How can I see which community sent each registration?",
    a: "Create a referral code for each community. Every code also has its own link, which fills in the code. The Referrals page counts the registrations from each community, and the code is included in the CSV export.",
  },
  {
    q: "Can I put a form on my own website?",
    a: "Yes. Publish the form, open its Share page and copy the code. It either adds a button that opens the form over your page, or shows the form inside the page. Responses arrive in your dashboard as usual.",
  },
  {
    q: "Can a coding agent make forms for me?",
    a: `Yes. One Forms has an MCP server that works with ${agents}. Create a key, add the server to your agent and ask for a form. Agents can create, edit and publish forms and create referral codes. They can't read people's responses.`,
  },
  {
    q: "Can I export the responses?",
    a: "Yes. Open a form's Responses page and choose Export CSV. The file has one row for each response and one column for each question.",
  },
];

/** Structured data for search engines. "<" is escaped so that text can't close the script tag. */
export const jsonLd = (data: object) => ({
  type: "application/ld+json",
  dangerouslySetInnerHTML: { __html: JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c") },
});
