import { z } from "zod";

/** The site's art in four colourings, made by turning its hues. */
export const ARTS = [
  { id: "glow", name: "Coral", hue: 0 },
  { id: "dusk", name: "Violet", hue: 275 },
  { id: "tide", name: "Mint", hue: 200 },
  { id: "grove", name: "Sand", hue: 110 },
] as const;

const ART_IDS: string[] = ARTS.map((a) => a.id);
const isColor = (value: string) => /^#[0-9a-f]{6}$/i.test(value);
export const isImageId = (value: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

export const designSchema = z.object({
  theme: z.enum(["dark", "light"]),
  /** An art id, "plain", or a colour such as "#1f6feb". */
  background: z.string().max(20),
  /** An art id, the id of an uploaded picture, or "" for none. */
  banner: z.string().max(60),
});
export type Design = z.infer<typeof designSchema>;

export const DEFAULT_DESIGN: Design = { theme: "dark", background: "glow", banner: "" };

export const artHue = (id: string) => ARTS.find((a) => a.id === id)?.hue;

/** A form's look, with anything unknown replaced. Forms saved before designs existed have none. */
export function designOf({ design }: { design?: Design }): Design {
  if (!design) return DEFAULT_DESIGN;
  const { theme, background, banner } = design;
  return {
    theme,
    background: ART_IDS.includes(background) || background === "plain" || isColor(background) ? background : DEFAULT_DESIGN.background,
    banner: ART_IDS.includes(banner) || isImageId(banner) ? banner : "",
  };
}
