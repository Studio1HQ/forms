import "server-only";
import { z } from "zod";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { stakesOf, stepUp, tierFor, TIERS, type Tier } from "./ai-models";
import { formDocSchema, keepExtras, normalizeDoc, type FormDoc } from "./form";

const SYSTEM = `You edit forms for One Forms. You get an existing form and a change to make, and return the whole form with that change applied.

Ask for what the request needs and leave out questions that nobody would act on. Order questions from easy to demanding, and split forms with more than about six questions into sections.

Form copy
- title: a short instruction or name, such as "Register for the spring hackathon". No full stop.
- intro: one or two short plain paragraphs separated by a blank line. Use only facts from the request; never invent dates, prizes, places or names.
- note: a short caveat shown above the button, or "".
- submitLabel: one to three words saying what happens, such as "Register".
- successTitle and successMessage: shown after submitting. Promise only what the request says will happen.
- Write in the language of the request, in sentence case.
- label, help, intro, note and successMessage may have [words](https://address) links, **bold**, *italic* and __underlined__ words. Link only addresses the request gives, and style little: most forms need none. intro, successMessage and the help of a section or text can also have "- " lists, and a coupon or other code to copy goes in \`backticks\` there.

Fields
- id: short unique snake_case.
- type: "short_text", "long_text", "email", "phone", "url", "number", "date", "time", "profile" (someone's profile on a social site: set "site" to "linkedin", "x", "instagram" or "github"; people type their username or paste a link, so use it for those sites and not "url"), "upload" (the person adds one picture, or one file with "original"; use it only when the request asks for a picture, a screenshot or a file), "select" (five or more options), "radio" (up to four options), "checkboxes" (several answers), "scale" (a number from min to max, with minLabel and maxLabel naming the ends), "rating" (stars, up to max), "grid_radio" and "grid_checkbox" (the same options, asked for every row; one or several answers a row), "consent" (one agreement tick box; the label is the statement), "section" (not a question: starts a new step and gives it a title in label and an optional line in help), "github_star", "referral_code", "text" (not a question: a title in label and a paragraph in help), "image" and "video" (not questions; keep existing ones, but never add any, because you can't supply the media).
- sections: everything after a section belongs to it until the next one. If there are sections, start the form with one. A section can have a condition, which hides all of it.
- referral_code: asks for a code that tells the organiser which community sent the person. Use it, at most once and not required, when the request mentions referrals, invite codes, partners or communities. The organiser creates the codes separately, so never invent any.
- github_star: asks for a GitHub username and verifies that the account has starred a repository. Use it, at most once, when the request mentions GitHub stars. Put the repository in "repo" as "owner/name" if the request names it; otherwise leave repo "" so the owner can fill it in. If the form also has a "profile" question for GitHub, put it before this one: its account is used, so nobody is asked twice.
- help: a hint only when the label isn't enough, otherwise "".
- required: true only if the response is useless without it.
- half: true to place two short related fields side by side, such as first and last name. Always use it in consecutive pairs.
- options: for select, radio, checkboxes and the columns of a grid; otherwise [].
- other: only for select, radio and checkboxes, when people may need an answer that isn't listed: the words of one more choice, such as "Other", where they type their own. Leave it out of options. Otherwise leave it out.
- rows, min, max, minLabel, maxLabel, media: leave out where the type doesn't use them. min is 0 or 1, and max is at most 10.
- repo: "" unless type is github_star.
- site: only for profile.
- original: only for upload, and true when the file itself is needed, such as a logo or a document: it is kept as it was sent. Without it people can add only a picture, which is made smaller and deleted after 40 days.
- showIfField and showIfValue: show this field only when an earlier select, radio or checkboxes field has exactly that option. Otherwise both "".

The form may be empty; then build what the request describes. Otherwise keep every id and everything the request doesn't mention exactly as it was. Put a new question in the section it belongs to, not simply at the end: a T-shirt size, a diet or an emergency contact goes with the questions about the person, right after their contact details.

Suggestions
Also return three suggestions: the most useful next changes to this form that you have not made. Write each as a short instruction of at most eight words that the owner could click, such as "Add a T-shirt size question". Suggest only what these field types can do.`;

const outputSchema = z.object({ form: formDocSchema.omit({ design: true, doneLink: true, emails: true, closes: true, again: true }), suggestions: z.array(z.string().max(120)).max(5) });

/** Whether AI can be used at all on this server. */
export const aiReady = () => Boolean(process.env.ANTHROPIC_API_KEY);

export class AiError extends Error {}

/** The form in a finished answer. Cut off or declined answers can hold half a form, so they give null. */
function read({ stop_reason, content }: Anthropic.Beta.BetaMessage) {
  if (stop_reason !== "end_turn") return null;
  try {
    return outputSchema.parse(JSON.parse(content.map((block) => (block.type === "text" ? block.text : "")).join("")));
  } catch {
    return null;
  }
}

/**
 * Changes a form as asked. New forms come from templates.ts, without AI.
 * The plan of the person asking and the size of the change decide which model does it: see ai-models.ts.
 */
export async function editForm(request: string, current: FormDoc, plan: string): Promise<{ doc: FormDoc; suggestions: string[] }> {
  const content = `Existing form:\n<form>\n${JSON.stringify({ ...current, design: undefined, doneLink: undefined, emails: undefined, closes: undefined })}\n</form>\n\nChange requested:\n${request}`;
  const stakes = stakesOf(request, current);
  const first = tierFor(plan, stakes);

  try {
    // A key that isn't tied to one workspace is refused unless the request names the workspace to use.
    const workspace = process.env.ANTHROPIC_WORKSPACE_ID?.trim();
    const client = new Anthropic({ timeout: 110_000, maxRetries: 1, ...(workspace ? { defaultHeaders: { "anthropic-workspace-id": workspace } } : {}) });
    const ask = async (tier: Tier) => {
      const { model, effort } = TIERS[tier];
      const answer = await client.beta.messages.create({
        model,
        max_tokens: 16_000,
        // A declined request is retried by the API on another model. Claude Haiku has no such retry and refuses a request that asks for one.
        ...(tier === "quick" ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
        system: SYSTEM,
        messages: [{ role: "user", content }],
        output_config: { effort, format: betaZodOutputFormat(outputSchema) },
      });
      // One line for each request. What an AI edit really costs is worked out from these.
      console.log(`AI edit: ${stakes} change, ${plan} plan, ${answer.model}, ${answer.usage.input_tokens} tokens in, ${answer.usage.output_tokens} out, ${answer.stop_reason}`);
      return answer;
    };
    let response = await ask(first);
    let written = read(response);
    // Rarely, an answer doesn't have the shape that was asked for, and the quick model can decline what a larger one would do.
    // Either way the next better model gets one try.
    const misshapen = !written && (response.stop_reason === "end_turn" || response.stop_reason === "schema_enforcement_failed");
    if (misshapen || (first === "quick" && response.stop_reason === "refusal")) {
      response = await ask(stepUp(first));
      written = read(response);
    }
    if (response.stop_reason === "refusal") {
      throw new AiError("The AI declined this request. Try describing the change differently.");
    }
    if (response.stop_reason === "max_tokens") {
      throw new AiError("That change is too long to make in one go. Ask for part of it, then the rest.");
    }
    if (response.stop_reason !== "end_turn" || !written) {
      throw new AiError("The AI returned an incomplete form. Try again.");
    }
    const { form, suggestions } = written;
    return { doc: normalizeDoc(keepExtras(form, current)), suggestions: suggestions.map((s) => s.trim()).filter(Boolean).slice(0, 3) };
  } catch (error) {
    if (error instanceof AiError) throw error;
    // Cloudflare's logs keep an error's stack but drop its message, so the status and message are logged as text.
    const reason = error instanceof Anthropic.APIError ? `${error.status} ${error.type ?? ""} ${error.message}` : error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.error(`Form edit failed: ${reason}`, error);
    if (error instanceof Anthropic.AuthenticationError) {
      throw new AiError("The Claude API key was rejected. Check ANTHROPIC_API_KEY on the server.");
    }
    if (error instanceof Anthropic.PermissionDeniedError) {
      throw new AiError("The Claude API key isn't allowed to make this request. Check its workspace, model access and limits in the Claude Console.");
    }
    if (error instanceof Anthropic.RateLimitError) {
      throw new AiError("The AI is busy right now. Wait a minute, then try again.");
    }
    if (error instanceof Anthropic.APIConnectionError) {
      throw new AiError("Couldn't reach the AI. Check the connection and try again.");
    }
    // No answer from the API at all: the SDK found no key to send.
    if (!(error instanceof Anthropic.APIError) && error instanceof Error && /authentication|api ?key|credential/i.test(error.message)) {
      throw new AiError("AI isn't set up yet. Add ANTHROPIC_API_KEY on the server, then restart or redeploy.");
    }
    throw new AiError("The AI couldn't change this form. Try again.");
  }
}
