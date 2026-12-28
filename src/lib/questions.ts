import type { Field, FormDoc } from "./form";
import { isNamed, leftOver, sharesName, splitRequest, type TemplateEntry } from "./template-list";

type Known = {
  name: string;
  find: RegExp;
  /** Ids and types that already ask this. */
  same: string[];
  /** Belongs next to the name and email. */
  personal?: true;
  /** Is about the person too, but belongs after their contact details: at the end of that section. */
  aboutThem?: true;
  field: Pick<Field, "type" | "label"> & Partial<Field>;
};

const k = (name: string, find: RegExp, same: string, field: Known["field"], personal?: true): Known => ({ name, find, same: same.split(" "), field, personal });
const optional = { required: false };
const aboutThem = (known: Known): Known => ({ ...known, aboutThem: true });

/** Questions people often name when they describe a form. They are added as written here, without AI. */
const KNOWN: Known[] = [
  k("name", /(?<!\b(?:team|company|college|school|project|product|event|user|brand|manager'?s) )\b(?:full |first |last )?names?\b/, "name first_name", { type: "short_text", label: "Name" }, true),
  k("email", /\be-?mails?\b/, "email", { type: "email", label: "Email" }, true),
  k("phone number", /\b(?:phone|mobile|whatsapp|contact number)s?\b/, "phone", { type: "phone", label: "Phone number" }, true),
  k("company", /\b(?:company|companies|organi[sz]ation|employer)\b/, "company organisation legal_company_name", { type: "short_text", label: "Company" }, true),
  k("college", /\b(?:college|university|school|institute)\b/, "college organisation", { type: "short_text", label: "College" }, true),
  k("job title", /\b(?:job title|designation|occupation|profession|role)s?\b/, "role job_title current_role roles", { type: "short_text", label: "Job title" }, true),
  k("city", /\b(?:city|cities|location|town)\b/, "city location city_and_country", { type: "short_text", label: "City" }, true),
  k("country", /\b(?:country|nationality)\b/, "country city_and_country location", { type: "short_text", label: "Country" }, true),
  k("address", /(?<!\be-?mail )\baddress(?:es)?\b/, "address home_address delivery_address", { type: "long_text", label: "Address" }, true),
  k("date of birth", /\b(?:dob|date of birth|birth ?date|birthday)\b/, "date_of_birth", { type: "date", label: "Date of birth" }, true),
  k("age", /\bages?\b/, "age age_group date_of_birth", { type: "number", label: "Age" }, true),
  k("gender", /\bgenders?\b/, "gender", { type: "select", label: "Gender", options: ["Woman", "Man", "Non-binary", "Another gender", "I'd rather not say"], ...optional }, true),
  k("department", /\bdepartments?\b/, "department", { type: "short_text", label: "Department" }, true),
  k("employee number", /\bemployee (?:id|number|code)\b/, "employee_number", { type: "short_text", label: "Employee number" }, true),
  k("student number", /\b(?:student (?:id|number)|roll (?:no|number))\b/, "student_number", { type: "short_text", label: "Student number" }, true),
  k("LinkedIn profile", /\blinked ?in\b/, "linkedin_profile profile", { type: "profile", site: "linkedin", label: "LinkedIn profile", ...optional }, true),
  k("X profile", /\b(?:twitter|x (?:profile|handle|account|username|id))\b/, "x_profile twitter", { type: "profile", site: "x", label: "X profile", ...optional }, true),
  k("Instagram profile", /\b(?:instagram|insta)\b/, "instagram instagram_profile", { type: "profile", site: "instagram", label: "Instagram profile", ...optional }, true),
  k("GitHub star check", /\bgithub stars?\b|\bstarr?(?:ed|ing)?\b[^,.]*\b(?:repo|repository|github)\b/, "github_star", { type: "github_star", label: "GitHub username", help: "Type your username or paste a link to your profile." }),
  k("GitHub profile", /\bgithub\b(?! stars?\b)(?! repo)/, "github_star github_profile code_repository", { type: "profile", site: "github", label: "GitHub profile", ...optional }, true),
  k("portfolio", /\b(?:portfolio|work samples?)\b/, "portfolio profile link_to_recent_work", { type: "url", label: "Portfolio", ...optional }),
  k("screenshot", /\b(?:screenshots?|photos?|pictures? uploads?|upload (?:a |an )?(?:picture|image|photo))\b/, "screenshot photo upload", { type: "upload", label: "Screenshot" }),
  k("resume", /\b(?:resum[eé]s?|cvs?)\b/, "resume resume_or_profile_link", { type: "url", label: "Link to your resume" }),
  k("cover letter", /\bcover letters?\b/, "cover_letter", { type: "long_text", label: "Cover letter" }),
  k("experience", /\bexperience\b/, "experience level years years_of_experience", { type: "select", label: "Experience level", options: ["None yet", "Less than 1 year", "1 to 3 years", "4 to 7 years", "8 years or more"] }),
  k("skills", /\bskills?\b/, "skills main_skill", { type: "long_text", label: "Skills" }),
  k("salary expectations", /\b(?:salary|ctc|compensation|pay)\b/, "salary_expectations", { type: "short_text", label: "Salary expectations" }),
  k("notice period", /\bnotice(?: period)?\b/, "notice", { type: "short_text", label: "Notice period" }),
  k("start date", /\b(?:start(?:ing)?|joining) date\b/, "start start_date preferred_start_date", { type: "date", label: "Start date" }),
  k("team name", /\bteam names?\b/, "team_name", { type: "short_text", label: "Team name" }),
  k("teammates", /\bteam ?(?:mates?|members?)\b/, "teammates team_members", { type: "long_text", label: "Teammates' names and emails", ...optional }),
  k("project idea", /\b(?:project )?ideas?\b/, "idea what_does_it_do", { type: "long_text", label: "What is your idea?", ...optional }),
  aboutThem(k("T-shirt size", /\bt-? ?shirts?\b|\b(?:shirt|hoodie) sizes?\b/, "size t_shirt_size", { type: "select", label: "T-shirt size", options: ["XS", "S", "M", "L", "XL", "XXL"] })),
  aboutThem(k("dietary requirements", /\b(?:diet\w*|allerg\w+|food (?:preference|choice)s?|vegetarian|vegan)\b/, "diet dietary_requirements", { type: "select", label: "Dietary requirements", options: ["None", "Vegetarian", "Vegan", "Gluten-free", "Other"] })),
  aboutThem(k("accessibility needs", /\b(?:accessib\w+|special needs)\b/, "access", { type: "long_text", label: "Is there anything you need to take part comfortably?", ...optional })),
  aboutThem(k("emergency contact", /\bemergency (?:contact|number|phone)s?\b/, "emergency_contact emergency_contact_s_name contact_s_name", { type: "short_text", label: "Emergency contact's name and phone" })),
  k("guests", /\b(?:guests?|plus ones?|number of (?:people|attendees))\b/, "guests number_of_people number_of_guests expected_guests", { type: "number", label: "How many guests are you bringing?", ...optional }),
  k("availability", /\bavailab\w+\b/, "availability notice times schedule", { type: "long_text", label: "When are you available?" }),
  k("preferred date", /\b(?:preferred|visit|appointment|booking) dates?\b/, "date preferred_date", { type: "date", label: "Preferred date" }),
  k("preferred time", /\b(?:preferred|visit|appointment|booking) times?\b/, "time preferred_time", { type: "time", label: "Preferred time" }),
  k("deadline", /\b(?:deadline|due date)s?\b/, "deadline needed_by", { type: "date", label: "Needed by" }),
  k("budget", /\bbudgets?\b/, "budget", { type: "short_text", label: "Budget" }),
  k("order number", /\border (?:id|number)s?\b/, "order_number", { type: "short_text", label: "Order number" }),
  k("rating", /\b(?:rating|rate)s?\b(?!.*\b(?:1|one) to (?:10|ten)\b)/, "rating", { type: "rating", label: "How would you rate it?" }),
  k("score from 1 to 10", /\b(?:1|one) to (?:10|ten)\b/, "how_would_you_rate_it_from_1_to_10", { type: "scale", label: "How would you rate it from 1 to 10?", min: 1, max: 10, minLabel: "Poor", maxLabel: "Excellent" }),
  k("reason", /\b(?:say|explain|tell (?:us|me)|and) why\b/, "why reason what_is_the_main_reason_for_your_answer", { type: "long_text", label: "What is the main reason for your answer?" }),
  k("song request", /\bsongs?\b/, "song_request songs", { type: "short_text", label: "Which song should we play?", ...optional }),
  k("recommendation score", /\b(?:nps|recommend\w*)\b/, "recommend", { type: "scale", label: "How likely are you to recommend us?", min: 0, max: 10, minLabel: "Not likely", maxLabel: "Very likely" }),
  k("how they heard about it", /\b(?:hear|heard|found) (?:about|of|us)\b|\bhow (?:they|people|you) (?:heard|found)\b/, "source how_did_you_hear_about_it where_did_you_first_hear_of_us", { type: "select", label: "How did you hear about it?", options: ["A friend or colleague", "Social media", "Search", "An event", "Somewhere else"] }),
  k("referral code", /\b(?:referral|invite|community) codes?\b/, "referral_code", { type: "referral_code", label: "Referral code", ...optional }),
  k("comments", /\b(?:comments?|remarks?|notes?|anything else)\b/, "comment comments message notes questions", { type: "long_text", label: "Comments", ...optional }),
  k("agreement", /\b(?:code of conduct|terms|consent)\b/, "consent", { type: "consent", label: "I agree to the terms" }),
];

const lower = (text: string) => text.toLowerCase().replace(/[‘’]/g, "'");

/** The questions someone names in a description, in the order they name them. "No phone number" doesn't count. */
export function askedIn(text: string): Known[] {
  const asks = lower(splitRequest(text).asks);
  if (!asks) return [];
  return KNOWN.map((known) => ({ known, at: known.find.exec(asks)?.index ?? -1 }))
    .filter(({ at }) => at >= 0 && !/\b(?:no|not|without|skip|except)(?: an?| the| their| any| for)*\s+$/.test(asks.slice(0, at)))
    .sort((a, b) => a.at - b.at)
    .map(({ known }) => known);
}

/** Words that only say that a question should be added. */
const FILLER = /\b(?:add|ask|include|collect|a|an|the|for|about|if|they|have|their|them|people|person|question|field|size|requirement|need|preference|detail|information|link|check|optional|any|your|with|to|of|and|whether)s?\b/g;

/** True for a suggestion such as "Add a T-shirt size question" when the form asks that already. "Add a rating for the food" says more, so it stays. */
export function isCovered(suggestion: string, doc: FormDoc): boolean {
  const text = lower(suggestion);
  if (!/^(?:add|ask|include|collect)\b/.test(text)) return false;
  const named = KNOWN.filter(({ find }) => find.test(text));
  if (!named.length) return false;
  const rest = named.reduce((left, { find }) => left.replace(find, " "), text).replace(FILLER, " ");
  if (/[a-z]/.test(rest)) return false;
  return named.every(({ find, same, field }) => doc.fields.some((f) => f.type !== "section" && f.type !== "text" && (same.includes(f.id) || same.includes(f.type) || (f.type === field.type && find.test(lower(f.label))))));
}

/** Whether a description says so much that no template covers it, so that AI should write the form. Templates are free, so a close one comes first. */
export function needsWriting(text: string, best: TemplateEntry | undefined): boolean {
  if (best && isNamed(text, best)) return false;
  // A given name goes into the title, and what the built-in questions add is there too. Neither needs AI.
  const plain = askedIn(text).reduce((left, { find }) => left.replace(find, " "), lower(text.replace(CALLED, " "))).replace(FILLER, " ");
  const { words, missing } = leftOver(plain, best);
  return words >= (best && sharesName(text, best) ? 5 : 3) && missing.length > words * 0.6;
}

/** A name given with "called" or "named". */
const CALLED = /\b(?:called|named|titled)\s+["“']?([^"”,.:\n]{2,80}?)["”']?\s*(?=$|[",”.:\n]|\b(?:with|that|which|and ask|to collect|collect)\b)/i;
const givenName = (text: string) => CALLED.exec(text)?.[1].trim() ?? "";

const firstUpper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Writes what a description asks for into a template: a given name, and the questions it doesn't have yet. */
export function fillIn(doc: FormDoc, text: string, make: (type: Field["type"], id: string) => Field): FormDoc {
  const given = text.trim();
  if (!given) return doc;
  const empty = doc.fields.length === 0;
  const asked = askedIn(given);
  const fields = [...doc.fields];

  for (const { field, same, personal, aboutThem } of asked) {
    if (fields.some((f) => same.includes(f.id) || same.includes(f.type))) continue;
    const id = field.type === "email" || field.type === "phone" || field.type === "github_star" ? field.type : field.label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
    const contact = fields.findLastIndex((f) => ["first_name", "last_name", "name", "email", "phone"].includes(f.id) || f.type === "email");
    // Agreements stay last.
    const end = fields.findLastIndex((f) => f.type !== "consent") + 1;
    // The section that asks who they are goes on until the next one. Without sections, the end is close enough.
    const next = fields.findIndex((f, i) => i > contact && f.type === "section");
    const at = aboutThem && contact >= 0 && next > 0 ? next : empty || field.type === "consent" ? fields.length : personal && contact >= 0 ? contact + 1 : end;
    fields.splice(at, 0, { ...make(field.type, id), ...field, id });
  }

  // A short description that fits no template is the best title a blank form can get.
  const plain = empty && !asked.length && given.length <= 80 && !given.includes("\n") && !/\b(?:blank|untitled|empty|scratch)\b/i.test(given) ? firstUpper(given) : "";
  return { ...doc, title: firstUpper(givenName(given)) || plain || doc.title, fields };
}
