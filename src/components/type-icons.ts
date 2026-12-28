import type { FieldType } from "@/lib/form";
import type { IconName } from "./silver";

/** The icon of each kind of question, in the editor and in the table of responses. */
export const TYPE_ICONS: Record<FieldType, IconName> = {
  short_text: "shortAnswer",
  long_text: "paragraph",
  radio: "oneChoice",
  checkboxes: "manyChoices",
  select: "dropdown",
  scale: "scale",
  rating: "star",
  grid_radio: "dotGrid",
  grid_checkbox: "boxGrid",
  date: "date",
  time: "time",
  email: "email",
  phone: "phone",
  url: "link",
  profile: "people",
  number: "number",
  upload: "file",
  consent: "agreement",
  github_star: "github",
  referral_code: "ticket",
  section: "section",
  text: "text",
  image: "image",
  video: "video",
};
