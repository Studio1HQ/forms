import type { Design } from "./design";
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

const look = (art: string, theme: Design["theme"] = "light"): Design => ({ theme, background: art, banner: art });

const event: FormDoc = {
  title: "Register for the event",
  intro: "Save your place. Tell us who is coming and what you need on the day.",
  note: "",
  submitLabel: "Register",
  successTitle: "You're on the list",
  successMessage: "",
  design: look("glow"),
  fields: [
    f("short_text", "first_name", "First name", { half: true }),
    f("short_text", "last_name", "Last name", { half: true }),
    f("email", "email", "Email"),
    f("radio", "attendance", "How will you attend?", { options: ["In person", "Online"] }),
    f("radio", "diet", "Dietary requirements", {
      options: ["None", "Vegetarian", "Vegan", "Other"],
      showIfField: "attendance",
      showIfValue: "In person",
    }),
    f("short_text", "diet_other", "Tell us what you can't eat", { showIfField: "diet", showIfValue: "Other" }),
    f("long_text", "questions", "Questions for the organisers", { required: false }),
  ],
};

const feedback: FormDoc = {
  title: "Tell us how it went",
  intro: "A few quick questions. Your answers decide what we change next.",
  note: "",
  submitLabel: "Send feedback",
  successTitle: "Thanks for telling us",
  successMessage: "",
  design: look("tide"),
  fields: [
    f("select", "rating", "How was it overall?", { options: ["Excellent", "Good", "Fair", "Poor", "Very poor"] }),
    f("checkboxes", "liked", "What worked well?", {
      required: false,
      options: ["Easy to use", "Quality", "Speed", "Support", "Price"],
    }),
    f("radio", "recommend", "Would you recommend us?", { options: ["Yes", "Maybe", "No"] }),
    f("long_text", "improve", "What should we improve?", { required: false }),
    f("email", "email", "Email, if you'd like a reply", { required: false }),
  ],
};

const job: FormDoc = {
  title: "Apply for this role",
  intro: "Show us work you're proud of. A person reads every application.",
  note: "",
  submitLabel: "Apply",
  successTitle: "Application received",
  successMessage: "",
  design: look("dusk"),
  fields: [
    f("section", "about", "About you"),
    f("short_text", "name", "Full name"),
    f("email", "email", "Email", { half: true }),
    f("phone", "phone", "Phone", { half: true, required: false }),
    f("section", "work", "Your work"),
    f("url", "cv", "Link to your CV"),
    f("url", "portfolio", "Portfolio or GitHub", { required: false }),
    f("number", "years", "Years of experience", { half: true }),
    f("date", "start", "Earliest start date", { half: true }),
    f("long_text", "why", "Why this role?"),
    f("consent", "privacy", "You may keep my details for this application"),
  ],
};

const contact: FormDoc = {
  title: "Contact us",
  intro: "Tell us what you need and we'll get back to you.",
  note: "",
  submitLabel: "Send message",
  successTitle: "Message sent",
  successMessage: "",
  design: look("grove"),
  fields: [
    f("short_text", "name", "Name", { half: true }),
    f("email", "email", "Email", { half: true }),
    f("radio", "topic", "What is it about?", { options: ["Sales", "Support", "Partnership", "Something else"] }),
    f("long_text", "message", "Message"),
  ],
};

const waitlist: FormDoc = {
  title: "Join the waitlist",
  intro: "Be among the first to try it.",
  note: "",
  submitLabel: "Join",
  successTitle: "You're on the waitlist",
  successMessage: "",
  design: look("glow", "dark"),
  fields: [
    f("email", "email", "Email"),
    f("select", "role", "What do you do?", {
      options: ["Developer", "Designer", "Founder", "Student", "Something else"],
    }),
    f("long_text", "use", "What would you use it for?", { required: false }),
  ],
};

type Template = { name: string; about: string; doc: FormDoc; suggestions: string[] };

export const TEMPLATES = {
  hackathon: {
    name: "Hackathon registration",
    about: "Sections, a GitHub star check and referral codes",
    doc: hackathonTemplate,
    suggestions: ["Add a T-shirt size question", "Ask for dietary requirements", "Ask for a portfolio link"],
  },
  blank: {
    name: "Blank form",
    about: "Your own questions",
    doc: blankTemplate,
    suggestions: ["Turn this into an event registration", "Turn this into a feedback form", "Turn this into a job application"],
  },
  event: {
    name: "Event registration",
    about: "In person or online, with diet",
    doc: event,
    suggestions: ["Add a T-shirt size question", "Ask how they heard about it", "Let them bring a guest"],
  },
  feedback: {
    name: "Feedback",
    about: "Rating, likes and what to improve",
    doc: feedback,
    suggestions: ["Ask what they used it for", "Ask why, if they rate it poor", "Ask for a testimonial"],
  },
  job: {
    name: "Job application",
    about: "Details, links and start date",
    doc: job,
    suggestions: ["Ask for salary expectations", "Ask about the right to work", "Ask where they are based"],
  },
  contact: {
    name: "Contact",
    about: "Topic and message",
    doc: contact,
    suggestions: ["Ask for a phone number", "Ask for the company name", "Ask how urgent it is"],
  },
  waitlist: {
    name: "Waitlist",
    about: "Email, role and use",
    doc: waitlist,
    suggestions: ["Ask for the company size", "Ask how they heard about us", "Add a referral code question"],
  },
} satisfies Record<string, Template>;

export type TemplateId = keyof typeof TEMPLATES;
