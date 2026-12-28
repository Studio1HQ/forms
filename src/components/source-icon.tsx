import { Code, Link2 } from "lucide-react";
import { sourceLogo, utmLogo } from "@/lib/sources";
import { Phosphor } from "./phosphor";

const SIZE = 18;

const Logo = ({ src }: { src: string }) => (
  // eslint-disable-next-line @next/next/no-img-element -- these are small files of our own, with nothing to make smaller
  <img src={src} alt="" width={SIZE} height={SIZE} loading="lazy" decoding="async" />
);

/** The logo of the place a visitor came from. A place we have no logo for shows its site's own icon. */
export function SourceIcon({ name }: { name: string }) {
  if (name === "Direct") return <Link2 size={SIZE} color="var(--dim)" aria-hidden="true" />;
  if (name === "Embedded form") return <Code size={SIZE} color="var(--dim)" aria-hidden="true" />;
  return <Logo src={sourceLogo(name) || "/logos/site.svg"} />;
}

/** The same for a link's utm_source, which can also be any other word. */
export function UtmIcon({ name }: { name: string }) {
  const logo = utmLogo(name);
  return logo ? <Logo src={logo} /> : <Phosphor name="tag" />;
}
