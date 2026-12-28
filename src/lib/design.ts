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

/** The size to make a banner in. Heights are a percentage of the width, and "percent" is the usual one. */
export const BANNER = { width: 1600, percent: 25, min: 12, max: 75 };
export const bannerPixels = (percent = BANNER.percent) => ({ width: BANNER.width, height: Math.round((BANNER.width * percent) / 100) });

export const designSchema = z.object({
  /** The page is NIGHT when dark and white when light. */
  theme: z.enum(["dark", "light"]),
  /** An art id, the id of an uploaded picture, or "" for none. */
  banner: z.string().max(60),
  /** The banner's height as a percentage of its width, 25 if missing. */
  bannerHeight: z.number().min(BANNER.min).max(BANNER.max).optional(),
  /** Which part of the picture shows when it doesn't all fit: 0 is the left or top, 100 the right or bottom. */
  bannerX: z.number().min(0).max(100).optional(),
  bannerY: z.number().min(0).max(100).optional(),
  /** The id of the picture shown with the form's link. Read it with coverPicture. */
  cover: z.string().max(60).optional(),
  /** "own" if the owner uploaded that picture. Otherwise the banner it was made from, as bannerKey writes it. */
  coverOf: z.string().max(120).optional(),
});
export type Design = z.infer<typeof designSchema>;

/** The dark of the site, the same as --night in globals.css. */
export const NIGHT = "#1b1a18";

/** The size apps show a link's picture in. */
export const COVER = { width: 1200, height: 630 };
export const OWN_COVER = "own";

/** The banner as it shows on the form. A cover made from another one is out of date. */
export const bannerKey = ({ banner, bannerHeight = BANNER.percent, bannerX = 50, bannerY = 50 }: Design) => (banner ? [banner, bannerHeight, bannerX, bannerY].join(" ") : "");
export const hasOwnCover = (design: Design) => design.coverOf === OWN_COVER && isImageId(design.cover ?? "");
/** Whether a cover still has to be made from the banner. */
export const needsCover = (design: Design) => Boolean(design.banner) && !hasOwnCover(design) && design.coverOf !== bannerKey(design);

/** Where a banner's picture is. The arts are drawn by the browser, so their pictures are the ones made for emails. */
export const bannerFile = (banner: string) => (isImageId(banner) ? `/api/banners/${banner}` : `/email/${banner}.jpg`);

/** The picture shown with a form's link: the owner's own, the one made from its banner, or until that is made the banner itself. Null without any. */
export function coverPicture(design: Design): { url: string; width?: number; height?: number } | null {
  const url = `/api/banners/${design.cover}`;
  if (hasOwnCover(design)) return { url };
  if (!design.banner) return null;
  return needsCover(design) || !design.cover ? { url: bannerFile(design.banner) } : { url, ...COVER };
}

export const DEFAULT_DESIGN: Design = { theme: "dark", banner: "" };

/** For pasting into an image tool. It says what a banner needs, so the result fits without cropping. */
export function bannerPrompt(title: string, idea: string, theme: Design["theme"], percent?: number): string {
  const { width, height } = bannerPixels(percent);
  return [
    `Create a banner image for the top of an online form called "${title}".`,
    idea.trim() && `What it shows: ${idea.trim().replace(/[.\s]+$/, "")}.`,
    `Size: exactly ${width} × ${height} pixels${height * 2 <= width ? ", a wide strip" : ""}.`,
    "Keep faces, logos and words in the middle, at least 100 pixels from every edge. Nothing important in the corners, because they are rounded.",
    `It sits on a plain ${theme === "dark" ? `dark charcoal (${NIGHT})` : "white"} page, so make it stand out against ${theme === "dark" ? "dark charcoal" : "white"}.`,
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
  const { theme, banner, bannerHeight, bannerX, bannerY, cover = "", coverOf } = design;
  const covered = isImageId(cover) && coverOf ? { cover, coverOf } : {};
  if (!ART_IDS.includes(banner) && !isImageId(banner)) return { theme, banner: "", ...(coverOf === OWN_COVER && covered) };
  return { theme, banner, ...(bannerHeight !== undefined && { bannerHeight }), ...(bannerX !== undefined && { bannerX }), ...(bannerY !== undefined && { bannerY }), ...covered };
}
