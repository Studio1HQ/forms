import { finishSignIn } from "@/lib/social-login";

/** Signs people in to One Forms. The route above this one checks who is answering a form. */
export const GET = (request: Request) => finishSignIn("github", request);
