import localFont from "next/font/local";

/** Our own copies under our own names. src/fonts/LICENSE.txt has the terms. */
const text = localFont({ src: "../fonts/one-text.woff2", variable: "--font-text", weight: "100 900", display: "swap" });
/** Headlines everywhere: landing page, log in, dashboard and people's forms. */
const headline = localFont({ src: "../fonts/one-display.woff2", variable: "--font-headline", weight: "100 1000", display: "swap" });

export { headline, text };
