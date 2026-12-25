import "server-only";
import { cookies, headers } from "next/headers";
import type { Currency } from "./plans";

/** The currency this person picked, or rupees in India and dollars everywhere else. */
export async function getCurrency(): Promise<Currency> {
  const picked = (await cookies()).get("currency")?.value;
  if (picked === "INR" || picked === "USD") return picked;
  const head = await headers();
  const country = head.get("x-vercel-ip-country") ?? head.get("cf-ipcountry");
  const india = country ? country === "IN" : /-IN\b/i.test(head.get("accept-language") ?? "");
  return india ? "INR" : "USD";
}
