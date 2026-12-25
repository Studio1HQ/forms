import { getAuth } from "@/lib/auth";

/** Every Better Auth address: signing up, logging in and out, and returning from Google. */
const handler = async (request: Request) => (await getAuth()).handler(request);

export { handler as GET, handler as POST };
