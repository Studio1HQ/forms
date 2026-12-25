import type { Metadata } from "next";
import { DocFrame } from "@/components/doc-page";
import styles from "./assets.module.css";

export const metadata: Metadata = {
  title: "Assets",
  description: "Download the One Forms logo, icon, symbol and banner as PNG files.",
  alternates: { canonical: "/assets" },
};

/** Files in public/brand. "on" is the colour behind the preview, so every version can be seen. */
const FILES = [
  { file: "one-forms-logo-white", name: "Logo, white", width: 2400, height: 860, on: "dark" },
  { file: "one-forms-logo-black", name: "Logo, black", width: 2400, height: 860, on: "light" },
  { file: "one-forms-icon-dark", name: "App icon, dark", width: 1024, height: 1024, on: "light" },
  { file: "one-forms-icon-light", name: "App icon, light", width: 1024, height: 1024, on: "dark" },
  { file: "one-forms-symbol-white", name: "Symbol, white", width: 2000, height: 1129, on: "dark" },
  { file: "one-forms-symbol-black", name: "Symbol, black", width: 2000, height: 1129, on: "light" },
  { file: "one-forms-banner", name: "Banner", width: 1200, height: 630, on: "full" },
] as const;

export default function Assets() {
  return (
    <DocFrame title="Assets" intro="The One Forms logo as PNG files.">
      <a href="/brand/one-forms-logos.zip" download className="pill pill-solid mt-6">
        Download all
      </a>
      <ul className={styles.files}>
        {FILES.map(({ file, name, width, height, on }) => (
          <li key={file} data-on={on}>
            <div className={styles.preview}>
              {/* eslint-disable-next-line @next/next/no-img-element -- shows the very file that is downloaded */}
              <img src={`/brand/${file}.png`} alt={`One Forms ${name.toLowerCase()}`} width={width} height={height} loading="lazy" />
            </div>
            <div className={styles.about}>
              <p>
                <b>{name}</b>
                <span>
                  {width} × {height}
                </span>
              </p>
              <a href={`/brand/${file}.png`} download className="pill" aria-label={`Download ${name} as PNG`}>
                PNG
              </a>
            </div>
          </li>
        ))}
      </ul>
    </DocFrame>
  );
}
