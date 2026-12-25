import { newField, type Field, type FormDoc } from "./form";

const f = (type: Field["type"], id: string, label: string, extra: Partial<Field> = {}): Field => ({
  ...newField(type, id),
  label,
  ...extra,
});

export const hackathonTemplate: FormDoc = {
  title: "Register for the hackathon",
  intro:
    "Build something over one weekend with a team of up to four. Tell us who you are and what you want to work on.\n\nTo register, star our repository on GitHub first. We check it when you submit.",
  note: "Registering doesn't guarantee a place. We confirm by email.",
  submitLabel: "Register",
  successTitle: "You're registered",
  successMessage: "We'll email you to confirm your place.",
  fields: [
    f("section", "about", "About you"),
    f("short_text", "first_name", "First name", { half: true }),
    f("short_text", "last_name", "Last name", { half: true }),
    f("email", "email", "Email"),
    f("short_text", "organisation", "College or company", { half: true }),
    f("select", "experience", "Experience level", {
      half: true,
      options: ["First hackathon", "One to three hackathons", "More than three hackathons"],
    }),
    f("github_star", "github", "GitHub username", { help: "Star the repository, then check your username here." }),
    f("section", "team_section", "Your team"),
    f("radio", "team", "Are you joining with a team?", { options: ["Yes", "No, find me one"] }),
    f("short_text", "team_name", "Team name", { showIfField: "team", showIfValue: "Yes" }),
    f("long_text", "teammates", "Teammates' names and emails", {
      required: false,
      showIfField: "team",
      showIfValue: "Yes",
    }),
    f("section", "finish", "Your project"),
    f("long_text", "idea", "What do you want to build?", { required: false }),
    f("referral_code", "referral", "Referral code", { help: "If a community sent you, enter its code." }),
    f("consent", "conduct", "I agree to follow the code of conduct"),
  ],
};

export const blankTemplate: FormDoc = {
  title: "Untitled form",
  intro: "",
  note: "",
  submitLabel: "Submit",
  successTitle: "Thanks, we have your response",
  successMessage: "",
  fields: [f("short_text", "name", "Name"), f("email", "email", "Email")],
};

/** Shown under "Your forms" until someone has a form of their own. It can be published as it is. */
export const exampleTemplate: FormDoc = {
  title: "One Forms",
  intro: "Save your place at our next community meetup.",
  note: "",
  submitLabel: "Save my place",
  successTitle: "You're on the list",
  successMessage: "We'll email you the address a day before.",
  fields: [
    f("section", "about", "About you"),
    f("short_text", "first_name", "First name", { half: true }),
    f("short_text", "last_name", "Last name", { half: true }),
    f("email", "email", "Email"),
    f("select", "role", "What do you do?", { options: ["Developer", "Designer", "Founder", "Student", "Something else"] }),
    f("section", "visit", "Your visit"),
    f("radio", "attendance", "How will you attend?", { options: ["In person", "Online"] }),
    f("radio", "diet", "Dietary requirements", {
      options: ["None", "Vegetarian", "Vegan", "Other"],
      showIfField: "attendance",
      showIfValue: "In person",
    }),
    f("checkboxes", "topics", "What would you like to hear about?", {
      required: false,
      options: ["AI tools", "Open source", "Design", "Careers"],
    }),
    f("long_text", "questions", "Questions for the organisers", { required: false }),
    f("consent", "conduct", "I agree to follow the code of conduct"),
  ],
  design: { theme: "dark", banner: "glow" },
};

type Template = { doc: FormDoc; suggestions: string[] };

export const TEMPLATES = {
  hackathon: {
    doc: hackathonTemplate,
    suggestions: ["Add a T-shirt size question", "Ask for dietary requirements", "Ask for a portfolio link"],
  },
  example: {
    doc: exampleTemplate,
    suggestions: ["Add a T-shirt size question", "Ask how they heard about it", "Let them bring a guest"],
  },
  blank: {
    doc: blankTemplate,
    suggestions: ["Turn this into an event registration", "Turn this into a feedback form", "Turn this into a job application"],
  },
} satisfies Record<string, Template>;

export type TemplateId = keyof typeof TEMPLATES;
