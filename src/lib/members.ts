export const MEMBER_DOMAIN = "studio1hq.com";

/** Whether this is a Studio1 email address. */
export const isMember = (email: string) => /^[^\s@]+$/.test(email.slice(0, -MEMBER_DOMAIN.length - 1)) && email.toLowerCase().endsWith(`@${MEMBER_DOMAIN}`);
