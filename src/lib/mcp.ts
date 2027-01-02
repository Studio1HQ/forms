import "server-only";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { ARTS, designSchema } from "./design";
import { embedCode } from "./embed-code";
import { FIELD_TYPES, keepExtras, normalizeDoc, PROFILE_SITE_IDS, statusNow, type FormDoc } from "./form";
import { createForm, createReferral, saveForm } from "./form-actions";
import { editableBy, getEditableForm, listReferrals } from "./forms";

const field = z.object({
  id: z.string().max(60).default("").describe("Short unique snake_case id. Needed if another field's condition refers to this one."),
  type: z
    .enum(FIELD_TYPES)
    .describe(
      "section starts a new step and is not a question. github_star checks that the person starred a repository. It asks for their GitHub username, unless a profile question for github comes before it: then that account is used. profile asks for a social profile on the site named in site: people type their username or paste a link, and the whole address is stored. upload takes one picture, such as a screenshot, which is deleted 40 days after the response, or with original a file that is kept. referral_code records which community sent them. consent is one tick box. select, radio and checkboxes need options. scale and rating ask for a number. grid_radio and grid_checkbox ask the same options for every row. text, image and video are not questions: they show content.",
    ),
  label: z.string().max(300).describe("The question, or the section title. This, help, intro, note and successMessage may have [words](https://address) links, **bold**, *italic* and __underlined__ words. In intro, successMessage and the help of a section or text, a code in `backticks` gets a Copy button."),
  help: z.string().max(500).default("").describe("Hint under the question, only if the label isn't enough."),
  required: z.boolean().default(true),
  half: z.boolean().default(false).describe("Half width. Use on two consecutive short fields, such as first and last name."),
  options: z.array(z.string().max(200)).max(100).default([]).describe("Choices, or the columns of a grid."),
  other: z.string().max(60).optional().describe('select, radio and checkboxes only: the words of one more choice, such as "Other", where people type their own answer. Leave it out of options. "" takes it away.'),
  original: z.boolean().optional().describe("upload only: takes a file of up to 4 MB (PNG, JPG, WebP, GIF, SVG, PDF, AI or EPS), such as a logo, and keeps it as it was sent."),
  rows: z.array(z.string().max(200)).max(30).optional().describe("Grids only: the rows."),
  min: z.number().optional().describe("scale only: 0 or 1."),
  max: z.number().optional().describe("scale: 2 to 10. rating: 3 to 10 stars."),
  minLabel: z.string().max(60).optional().describe("scale only: what the lowest number means."),
  maxLabel: z.string().max(60).optional().describe("scale only: what the highest number means."),
  media: z.string().max(500).optional().describe("video: a YouTube or Vimeo link. image: people upload pictures in the editor, so leave this out."),
  repo: z.string().max(200).default("").describe('github_star only: the repository to star, as "owner/name".'),
  repos: z.array(z.string().max(200)).max(4).optional().describe('github_star only: up to four more repositories to star, each as "owner/name". One username is checked against all of them.'),
  repoLinks: z.array(z.string().max(300)).max(5).optional().describe('github_star only: the link each "Star on GitHub" button opens instead of the repository\'s page, such as a short link that counts clicks. In the order of repo and then repos, with "" for none. Leave out unless the person gives such links.'),
  site: z.enum(PROFILE_SITE_IDS).optional().describe("profile only: linkedin, x, instagram or github. linkedin when left out."),
  signIn: z.boolean().optional().describe("github_star only: people sign in to GitHub to prove the account is theirs. Leave out and they type a username, whose public stars are checked."),
  showIfField: z.string().max(60).default("").describe("Show only if this earlier select, radio, checkboxes or consent field…"),
  showIfValue: z.string().max(200).default("").describe("…has exactly this answer."),
});

const texts = {
  title: z.string().min(1).max(200),
  intro: z.string().max(3000).describe("Shown beside the form. Separate paragraphs with a blank line."),
  note: z.string().max(500).describe("Short caveat above the button."),
  submitLabel: z.string().max(60).describe('Button text, such as "Register".'),
  successTitle: z.string().max(200),
  successMessage: z.string().max(1000),
};
const arts = ARTS.map((a) => `"${a.id}" (${a.name.toLowerCase()})`).join(", ");
const design = designSchema
  .omit({ cover: true, coverOf: true })
  .extend({
    banner: designSchema.shape.banner.describe(`Strip across the top: ${arts}, or "" for none. People upload their own picture in the editor.`),
  })
  .describe("How the form looks. Leave it out for the standard dark look.");
const closes = z
  .object({
    at: z.iso.datetime({ offset: true }).optional().describe("A time with its time zone, such as 2027-01-05T18:00:00+05:30."),
    after: z.number().int().min(0).optional().describe("The number of responses it takes."),
  })
  .describe("When the published form stops taking responses by itself. Pass {} to take this away.");
const fields = z.array(field).min(1).max(80).describe("Questions and sections, in order.");
const formId = z.string().describe("The form's id, from create_form or list_forms.");

const reply = (value: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] });
const problem = (text: string) => ({ isError: true, content: [{ type: "text" as const, text }] });
const NOT_FOUND = "There is no form with that id in this account. Use list_forms to see the ids.";

/** One server per request, limited to the forms this person can change. */
export function createMcpServer(userId: string, origin: string) {
  const server = new McpServer(
    { name: "one-forms", version: "1.0.0" },
    {
      instructions:
        "One Forms makes web forms that validate answers and collect responses. create_form saves a draft. Show the person its edit link, and call publish_form only when they want it live. For a hackathon, consider sections, a github_star question and a referral_code question.",
    },
  );

  const summary = (form: { id: string; slug: string; status: "draft" | "live" | "closed"; responses: number; doc: Pick<FormDoc, "title" | "submitLabel" | "closes"> }) => ({
    id: form.id,
    title: form.doc.title,
    status: statusNow(form),
    editUrl: `${origin}/forms/${form.id}`,
    publicUrl: form.status === "live" ? `${origin}/f/${form.slug}` : null,
    // HTML for the person's own site: a button that opens the form over the page, or the form itself.
    ...(form.status === "live" && {
      embedPopup: embedCode("popup", { origin, slug: form.slug, label: form.doc.submitLabel }),
      embedInline: embedCode("inline", { origin, slug: form.slug, label: form.doc.submitLabel }),
      // The same without a script, for sites that don't allow one.
      embedLink: embedCode("link", { origin, slug: form.slug, label: form.doc.submitLabel }),
      embedIframe: embedCode("iframe", { origin, slug: form.slug, label: form.doc.submitLabel, title: form.doc.title }),
    }),
  });

  server.registerTool(
    "create_form",
    {
      title: "Create a form",
      description: "Creates a draft form. Nobody can answer it until publish_form is called.",
      inputSchema: {
        title: texts.title,
        fields,
        intro: texts.intro.default(""),
        note: texts.note.default(""),
        submitLabel: texts.submitLabel.default("Submit"),
        successTitle: texts.successTitle.default(""),
        successMessage: texts.successMessage.default(""),
        design: design.optional(),
        closes: closes.optional(),
      },
      annotations: { destructiveHint: false, openWorldHint: false },
    },
    async (input) => reply(summary(await createForm(userId, normalizeDoc(input)))),
  );

  server.registerTool(
    "list_forms",
    {
      title: "List forms",
      description: "Lists this person's forms and those of their organizations, with their status, number of responses, and whether they are in the archive.",
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => {
      const db = await getDb();
      const { forms } = schema;
      const rows = await db
        .select({ id: forms.id, slug: forms.slug, status: forms.status, doc: forms.doc, responses: forms.responses, archivedAt: forms.archivedAt })
        .from(forms)
        .where(editableBy(userId))
        .orderBy(desc(forms.updatedAt))
        .limit(100);
      return reply(rows.map((row) => ({ ...summary(row), responses: row.responses, archived: row.archivedAt !== null })));
    },
  );

  server.registerTool(
    "get_form",
    {
      title: "Read a form",
      description: "Returns a form's text, fields and referral codes. Call it before update_form.",
      inputSchema: { formId },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (input) => {
      const form = await getEditableForm(input.formId, userId);
      if (!form) return problem(NOT_FOUND);
      const referrals = await listReferrals(form.id);
      return reply({
        ...summary(form),
        form: form.doc,
        referrals: referrals.map(({ name, code, active, registrations }) => ({ name, code, active, registrations })),
      });
    },
  );

  server.registerTool(
    "update_form",
    {
      title: "Change a form",
      description:
        "Changes only what is passed. If fields is passed it replaces all fields, so include the ones to keep, with their ids. Changes to a live form appear immediately.",
      inputSchema: {
        formId,
        title: texts.title.optional(),
        fields: fields.optional(),
        intro: texts.intro.optional(),
        note: texts.note.optional(),
        submitLabel: texts.submitLabel.optional(),
        successTitle: texts.successTitle.optional(),
        successMessage: texts.successMessage.optional(),
        design: design.optional(),
        closes: closes.optional(),
      },
      annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    async ({ formId, ...change }) => {
      const form = await getEditableForm(formId, userId);
      if (!form) return problem(NOT_FOUND);
      const given = Object.fromEntries(Object.entries(change).filter(([, value]) => value !== undefined));
      const result = await saveForm(form, userId, { doc: keepExtras({ ...form.doc, ...given }, form.doc), version: form.version });
      return "problem" in result ? problem(result.problem) : reply(summary({ ...form, ...result }));
    },
  );

  server.registerTool(
    "publish_form",
    {
      title: "Publish a form",
      description: "Makes the form public so people can answer it, and returns the link to share and HTML to embed the form in a website.",
      inputSchema: { formId },
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async (input) => {
      const form = await getEditableForm(input.formId, userId);
      if (!form) return problem(NOT_FOUND);
      const result = await saveForm(form, userId, { status: "live" });
      return "problem" in result ? problem(result.problem) : reply(summary({ ...form, ...result }));
    },
  );

  server.registerTool(
    "create_referral_code",
    {
      title: "Create a referral code",
      description: "Creates a code and tracked link for one community, so its registrations can be counted.",
      inputSchema: {
        formId,
        community: z.string().trim().min(1).max(80),
        code: z.string().max(24).default("").describe("Leave empty to generate one."),
      },
      annotations: { destructiveHint: false, openWorldHint: false },
    },
    async (input) => {
      const form = await getEditableForm(input.formId, userId);
      if (!form) return problem(NOT_FOUND);
      const result = await createReferral(form.id, input.community, input.code);
      if ("problem" in result) return problem(result.problem!);
      const { name, code } = result.referral;
      return reply({ community: name, code, link: `${origin}/f/${form.slug}?ref=${code}`, works: form.status === "live" ? "now" : "once the form is published" });
    },
  );

  return server;
}
