import { z } from "zod";

/** The site's art in four colourings, made by turning its hues. */
export const ARTS = [
  { id: "glow", name: "Coral", hue: 0 },
  { id: "dusk", name: "Violet", hue: 275 },
  { id: "tide", name: "Mint", hue: 200 },
  { id: "grove", name: "Sand", hue: 110 },
] as const;

const ART_IDS: string[] = ARTS.map((a) => a.id);
export const isImageId = (value: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

export const designSchema = z.object({
  /** The page is black when dark and white when light. */
  theme: z.enum(["dark", "light"]),
  /** An art id, the id of an uploaded picture, or "" for none. */
  banner: z.string().max(60),
});
export type Design = z.infer<typeof designSchema>;

export const DEFAULT_DESIGN: Design = { theme: "dark", banner: "" };

export const BANNER = { width: 1600, height: 400 };

/** For pasting into an image tool. It says what a banner needs, so the result fits without cropping. */
export function bannerPrompt(title: string, idea: string, theme: Design["theme"]): string {
  return [
    `Create a banner image for the top of an online form called "${title}".`,
    idea.trim() && `What it shows: ${idea.trim().replace(/[.\s]+$/, "")}.`,
    `Size: exactly ${BANNER.width} × ${BANNER.height} pixels, a wide 4:1 strip.`,
    "Keep faces, logos and words in the middle, at least 100 pixels from every edge. Nothing important in the corners, because they are rounded.",
    `It sits on a plain ${theme === "dark" ? "black" : "white"} page, so make it stand out against ${theme === "dark" ? "black" : "white"}.`,
    "Clean, professional and sharp. No borders, buttons, watermarks or mock-up frames.",
    "Export as PNG or JPG.",
  ]
    .filter(Boolean)
    .join("\n");
}

export const artHue = (id: string) => ARTS.find((a) => a.id === id)?.hue;

/** A form's look, with anything unknown replaced. Forms saved before designs existed have none. */
export function designOf({ design }: { design?: Design }): Design {
  if (!design) return DEFAULT_DESIGN;
  const { theme, banner } = design;
  return { theme, banner: ART_IDS.includes(banner) || isImageId(banner) ? banner : "" };
}
