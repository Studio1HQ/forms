import "server-only";

export const PROVIDERS = ["google", "github"] as const;
export type Provider = (typeof PROVIDERS)[number];

export const keysOf = (provider: Provider) => ({
  clientId: process.env[`${provider.toUpperCase()}_CLIENT_ID`] ?? "",
  clientSecret: process.env[`${provider.toUpperCase()}_CLIENT_SECRET`] ?? "",
});

export const isReady = (provider: Provider) => Object.values(keysOf(provider)).every(Boolean);

/** Buttons to show. While developing, both, so the login screen looks finished before the keys are in. */
export const shownProviders = () => PROVIDERS.filter((provider) => process.env.NODE_ENV === "development" || isReady(provider));
