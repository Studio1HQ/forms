import { finishSignIn } from "@/lib/social-login";

export const GET = (request: Request) => finishSignIn("google", request);
