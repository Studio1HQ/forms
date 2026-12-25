import styles from "./glow.module.css";

/** The "product by Studio1" credit at the bottom of the landing, login and access pages. */
export function Maker() {
  return (
    <footer className={styles.footer}>
      <a href="https://www.studio1hq.com" className={styles.maker}>
        A product by
        <picture>
          <source srcSet="/studio1-orange.svg" media="(max-aspect-ratio: 1/1)" />
          <img src="/studio1-orange-on-dark.svg" alt="Studio1" width={92} height={22} />
        </picture>
      </a>
    </footer>
  );
}
