import { z } from "zod";

export const orgName = z.object({ name: z.string().trim().min(1, "Enter a name.").max(80, "Use up to 80 characters.") });
