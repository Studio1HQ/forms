import { artHue, isImageId } from "@/lib/design";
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

/** The strip across the top of a form: art or the owner's picture. Decoration, so it has no text. */
export function Banner({ id }: { id: string }) {
  if (!id) return null;
  return (
    <div className={styles.banner} aria-hidden="true">
      {isImageId(id) ? (
        // eslint-disable-next-line @next/next/no-img-element -- already resized when it was uploaded
        <img src={`/api/banners/${id}`} alt="" />
      ) : (
        <Art id={id} fit />
      )}
    </div>
  );
}
