import { DM_Sans, Geist } from "next/font/google";

export const geist = Geist({ variable: "--font-geist", subsets: ["latin", "latin-ext"] });
/** Headlines everywhere: landing page, log in, dashboard and people's forms. */
export const headline = DM_Sans({ variable: "--font-headline", subsets: ["latin", "latin-ext"], axes: ["opsz"] });
