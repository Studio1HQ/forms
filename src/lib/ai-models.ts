import { isQuestion, type FormDoc } from "./form";

/**
 * The Claude models an AI edit can run on, cheapest first. An edit returns the whole form, so the price of the
 * answer is most of the cost: about a sixth of a cent on quick, 3 cents on balanced and 6 cents on best
 * for a form of sixteen questions. That is an estimate from the prices on 2026-12-26, not a measurement:
 * every edit logs its token counts as "AI edit: …", and the real figures come from those.
 */
export const TIERS = {
  quick: { model: "claude-haiku-5-5", effort: "medium" },
  balanced: { model: "claude-sonnet-5-6", effort: "medium" },
  best: { model: "claude-opus-5-6", effort: "medium" },
} as const;

export type Tier = keyof typeof TIERS;
export type Stakes = "small" | "large";

/**
 * Which model each kind of edit gets. This table is the place to tune cost against quality.
 * - People on the free plan are deciding whether One Forms is any good, and have 30 credits in all, so they get the better models.
 * - People who pay make most of the edits. Their small ones go to the quick model, which is also the fastest.
 */
const ROUTES: Record<"trial" | "paid", Record<Stakes, Tier>> = {
  trial: { small: "balanced", large: "best" },
  paid: { small: "quick", large: "best" },
};

/** A request this long is a brief, not a tweak. */
const LONG_REQUEST = 240;
/** A form with fewer questions than this is still being built. */
const FEW_QUESTIONS = 3;
/** Words that mean the whole form changes, or that questions start depending on each other. */
const WHOLE_FORM =
  /\b(?:translat\w*|rewrit\w*|rewrote|redesign\w*|restructur\w*|reorgani[sz]\w*|rework\w*|overhaul\w*|shorten|simplify|from scratch|start (?:over|again)|(?:whole|entire|full) form|(?:all|every|each)(?: of)?(?: the)? (?:questions?|fields?|sections?|steps?|pages?)|only (?:if|when)|depending on|conditions?|conditional|logic|branch\w*)\b/i;

/**
 * How much can go wrong. Large: building a form, a long brief, or a change to the whole form or to how questions
 * depend on each other. Small: one change to a form that exists, such as a click on a suggestion.
 */
export function stakesOf(request: string, current: FormDoc): Stakes {
  const questions = current.fields.filter((field) => isQuestion(field.type)).length;
  return questions < FEW_QUESTIONS || request.length > LONG_REQUEST || WHOLE_FORM.test(request) ? "large" : "small";
}

export const tierFor = (plan: string, stakes: Stakes): Tier => ROUTES[plan === "free" ? "trial" : "paid"][stakes];

/** The next better model, for a second try when the first answer can't be used. The best one is tried again. */
export const stepUp = (tier: Tier): Tier => (tier === "quick" ? "balanced" : "best");
