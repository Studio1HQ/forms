import { artHue, BANNER, isImageId, type Design } from "@/lib/design";
import styles from "./form.module.css";
import glow from "./glow.module.css";

/** The site's art, recoloured. "fit" scales it to its box instead of the screen. */
export function Art({ id, fit = false }: { id: string; fit?: boolean }) {
  const hue = artHue(id);
  return (
    <>
      <span className={`${glow.glow} ${fit ? styles.fit : ""}`} style={hue ? { filter: `hue-rotate(${hue}deg)` } : undefined} />
      <span className={glow.grain} />
    </>
  );
}

/** The strip across the top of a form: art or the owner's picture, in the same shape everywhere. Decoration, so it has no text. */
export function Banner({ design }: { design: Pick<Design, "banner" | "bannerHeight" | "bannerX" | "bannerY"> }) {
  const { banner: id, bannerHeight = BANNER.percent, bannerX = 50, bannerY = 50 } = design;
  if (!id) return null;
  return (
    <div className={styles.banner} style={{ aspectRatio: 100 / bannerHeight }} aria-hidden="true">
      {isImageId(id) ? (
        // eslint-disable-next-line @next/next/no-img-element -- already resized when it was uploaded
        <img src={`/api/banners/${id}`} alt="" draggable={false} style={{ objectPosition: `${bannerX}% ${bannerY}%` }} />
      ) : (
        <Art id={id} fit />
      )}
    </div>
  );
}
