/** Each kind of template has a colour, for its icon and its small pictures. */
const TONES: Record<string, string> = {
  Events: "#6741d9",
  Submissions: "#1c7ed6",
  Marketing: "#e8590c",
  Feedback: "#099268",
  Hiring: "#a35a20",
  People: "#ae3ec9",
  "IT and operations": "#4263eb",
  "Sales and service": "#d17a00",
  Finance: "#2f9e44",
  "Legal and safety": "#3b5b86",
  Education: "#0c8599",
  Health: "#e03131",
  Community: "#e64980",
  "Property and travel": "#5c8a12",
};

/** Nothing for "All" and the blank form, which stay silver. */
export const toneOf = (group: string): string | undefined => TONES[group];
