import type { Metadata } from "next";
import { geist, headline } from "@/lib/fonts";
import { DESCRIPTION, siteUrl, TITLE } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: TITLE, template: "%s | One Forms" },
  description: DESCRIPTION,
  applicationName: "One Forms",
  openGraph: { type: "website", siteName: "One Forms", locale: "en" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Browser extensions add attributes to <html> before React loads, which would log a warning.
    <html lang="en" className={`${geist.variable} ${headline.variable} antialiased`} suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col">{children}</body>
    </html>
  );
}
