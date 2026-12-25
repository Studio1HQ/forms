const MEMBER_DOMAIN = "studio1hq.com";

/** Studio1's own people. Accounts are only made for emails that were checked, so this can be trusted. */
export const isMember = (email: string) => email.toLowerCase().endsWith(`@${MEMBER_DOMAIN}`);
