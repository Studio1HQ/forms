import { boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { FormDoc, StoredAnswer } from "@/lib/form";
// A relative path, because drizzle-kit reads this file too and doesn't know "@/".
import { LINK_ROLES, ROLES } from "../lib/roles";
import { PERIODS } from "../lib/plans";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  /** True once Google or GitHub has vouched for the email. */
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  /** AI requests left. New accounts start with 30. */
  credits: integer("credits").notNull().default(30),
  /** An id from lib/plans.ts. */
  plan: text("plan").notNull().default("free"),
  /** How a paid plan is paid. Empty on Free. */
  planPeriod: text("plan_period", { enum: PERIODS }),
  /** A paid plan is paid until then. After it the account goes back to Free: see "settled" in lib/plans.ts. */
  planUntil: timestamp("plan_until", { withTimezone: true }),
  /** When the credits are next made new. Empty when the plan ends first. */
  creditsResetAt: timestamp("credits_reset_at", { withTimezone: true }),
  createdAt: createdAt(),
});

/** Every time an account's plan was set, and by what. lib/billing.ts writes these. */
export const planChanges = pgTable(
  "plan_changes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    plan: text("plan").notNull(),
    period: text("period", { enum: PERIODS }),
    until: timestamp("until", { withTimezone: true }),
    /** "team" for a Studio1 member, or the name of the payment provider. */
    source: text("source").notNull(),
    /** The member who did it. */
    byUserId: uuid("by_user_id").references(() => users.id, { onDelete: "set null" }),
    /** The payment provider's id for the event. Unique, so an event that arrives twice counts once. */
    ref: text("ref").unique(),
    note: text("note").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [index("plan_changes_user_idx").on(t.userId, t.createdAt)],
);

/** Better Auth reads and writes this table and the next two. */
export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** The cookie also carries a signature, so this value alone can't log anyone in. */
    token: text("token").notNull().unique(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/** The ways each person logs in: "credential" (a password), "google" or "github". */
export const accounts = pgTable(
  "accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    providerId: text("provider_id").notNull(),
    /** Their permanent id at the provider. */
    accountId: text("account_id").notNull(),
    password: text("password"),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("accounts_provider_idx").on(t.providerId, t.accountId), index("accounts_user_idx").on(t.userId)],
);

/** Google and GitHub sign-ins that are under way. */
export const verifications = pgTable(
  "verifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("verifications_identifier_idx").on(t.identifier)],
);

/** Keys people give their coding agents. Only the hash is kept. */
export const apiKeys = pgTable(
  "api_keys",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    hash: text("hash").notNull().unique(),
    /** Last four characters, so people can tell keys apart. */
    hint: text("hint").notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("api_keys_user_idx").on(t.userId)],
);

/** A team. Everyone in it can open, change and publish the forms its people put in it. */
export const orgs = pgTable("orgs", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  /** The secret in the link that adds people. Changing it stops the old link. */
  inviteToken: uuid("invite_token").notNull().defaultRandom().unique(),
  /** The role of people who join with that link. */
  inviteRole: text("invite_role", { enum: LINK_ROLES }).notNull().default("viewer"),
  createdAt: createdAt(),
});

export const orgMembers = pgTable(
  "org_members",
  {
    orgId: uuid("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    /** What they can do is in lib/roles.ts. */
    role: text("role", { enum: ROLES }).notNull().default("viewer"),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.orgId, t.userId] }), index("org_members_user_idx").on(t.userId)],
);

/** Emails without an account yet. They join when they first log in. */
export const orgInvites = pgTable(
  "org_invites",
  {
    orgId: uuid("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    /** The role they get when they join. */
    role: text("role", { enum: ROLES }).notNull().default("viewer"),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.orgId, t.email] }), index("org_invites_email_idx").on(t.email)],
);

export const forms = pgTable(
  "forms",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Who made it. Their plan applies to it. */
    ownerId: uuid("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    /** The organization it was put in, if any. */
    orgId: uuid("org_id").references(() => orgs.id, { onDelete: "set null" }),
    slug: text("slug").notNull().unique(),
    status: text("status", { enum: ["draft", "live", "closed"] }).notNull().default("draft"),
    doc: jsonb("doc").$type<FormDoc>().notNull(),
    /** Next changes the AI proposes, shown in the editor. */
    suggestions: jsonb("suggestions").$type<string[]>().notNull().default([]),
    /** The secret in the link that adds admins. Changing it stops the old link. */
    adminToken: uuid("admin_token").notNull().defaultRandom().unique(),
    /** Goes up with every edit, so two people can't overwrite each other without knowing. */
    version: integer("version").notNull().default(0),
    /** How many responses it has. The database keeps this up to date itself (drizzle/0017), so lists of forms never count rows. */
    responses: integer("responses").notNull().default(0),
    updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("forms_owner_idx").on(t.ownerId), index("forms_org_idx").on(t.orgId)],
);

/** People the owner lets see a form's responses. */
export const formAdmins = pgTable(
  "form_admins",
  {
    formId: uuid("form_id").notNull().references(() => forms.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.formId, t.userId] }), index("form_admins_user_idx").on(t.userId)],
);

/** People who were emailed a link to a form, so nobody gets it twice. */
export const formInvites = pgTable(
  "form_invites",
  {
    formId: uuid("form_id").notNull().references(() => forms.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.formId, t.email] }), index("form_invites_email_idx").on(t.email, t.createdAt)],
);

/** Everyone who was ever invited to a form, without their address. It stays when the form is deleted, so that "no more invites" does too. */
export const invitees = pgTable("invitees", {
  /** SHA-256 of the address, in small letters. */
  hash: text("hash").primaryKey(),
  /** The secret in the link that stops invites. */
  token: uuid("token").notNull().defaultRandom().unique(),
  stoppedAt: timestamp("stopped_at", { withTimezone: true }),
});

/** Banner pictures for forms, as base64 JPEGs of at most 500 KB. */
export const banners = pgTable(
  "banners",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    formId: uuid("form_id").notNull().references(() => forms.id, { onDelete: "cascade" }),
    jpeg: text("jpeg").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("banners_form_idx").on(t.formId, t.createdAt)],
);

/** One per community, partner or channel. Works as a link (?ref=CODE) and as a typed code. */
export const referrals = pgTable(
  "referrals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    formId: uuid("form_id").notNull().references(() => forms.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    code: text("code").notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("referrals_code_idx").on(t.formId, t.code)],
);

export const submissions = pgTable(
  "submissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    formId: uuid("form_id").notNull().references(() => forms.id, { onDelete: "cascade" }),
    /** Labels are stored with the answers so later edits to the form don't rewrite history. */
    answers: jsonb("answers").$type<StoredAnswer[]>().notNull(),
    referralId: uuid("referral_id").references(() => referrals.id, { onDelete: "set null" }),
    /** GitHub username when the form checks for a star: one response per account. */
    dedupeKey: text("dedupe_key"),
    createdAt: createdAt(),
  },
  (t) => [
    index("submissions_form_idx").on(t.formId, t.createdAt),
    uniqueIndex("submissions_dedupe_idx").on(t.formId, t.dedupeKey),
  ],
);

/**
 * Pictures people upload with their answers, as base64 JPEGs. Each belongs to one "upload" question of one form, and to a
 * response once it is sent. They are deleted after "expiresAt": lib/uploads.ts sets it and clears them out.
 */
export const uploads = pgTable(
  "uploads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    formId: uuid("form_id").notNull().references(() => forms.id, { onDelete: "cascade" }),
    fieldId: text("field_id").notNull(),
    /** Empty until the response is sent. A picture that never gets one is deleted after an hour. */
    submissionId: uuid("submission_id").references(() => submissions.id, { onDelete: "cascade" }),
    jpeg: text("jpeg").notNull(),
    bytes: integer("bytes").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("uploads_form_idx").on(t.formId), index("uploads_expires_idx").on(t.expiresAt)],
);

/**
 * One row each time someone opens a live form. It holds no IP address and nothing that
 * follows a person from one visit to the next. lib/views.ts writes and counts these.
 */
export const views = pgTable(
  "form_views",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    formId: uuid("form_id").notNull().references(() => forms.id, { onDelete: "cascade" }),
    /** The site they came from, as a host name. Empty if they typed the address or the browser didn't say. */
    referrer: text("referrer").notNull().default(""),
    /** utm_source, utm_medium and utm_campaign from the link they opened. */
    utmSource: text("utm_source").notNull().default(""),
    utmMedium: text("utm_medium").notNull().default(""),
    utmCampaign: text("utm_campaign").notNull().default(""),
    /** The referral link they opened, if any. */
    referralId: uuid("referral_id").references(() => referrals.id, { onDelete: "set null" }),
    /** Where Cloudflare places their network. Empty on other hosts. The country is two letters. */
    country: text("country").notNull().default(""),
    region: text("region").notNull().default(""),
    city: text("city").notNull().default(""),
    device: text("device", { enum: ["desktop", "mobile", "tablet"] }).notNull().default("desktop"),
    /** Shown inside another site, where the referrer is that site. */
    embed: boolean("embed").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("form_views_form_idx").on(t.formId, t.createdAt)],
);

/** People outside Studio1 who asked for an account. */
export const accessRequests = pgTable("access_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  company: text("company").notNull(),
  focus: text("focus").notNull().default(""),
  companySize: text("company_size").notNull().default(""),
  jobTitle: text("job_title").notNull().default(""),
  purpose: text("purpose").notNull(),
  /** Set once a member has invited them. */
  inviteHash: text("invite_hash"),
  createdAt: createdAt(),
});

/** What people with an account asked Studio1 for. See lib/requests.ts for the kinds. */
export const requests = pgTable(
  "requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    details: text("details").notNull(),
    status: text("status", { enum: ["open", "doing", "done"] }).notNull().default("open"),
    /** Studio1's answer. */
    reply: text("reply").notNull().default(""),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("requests_user_idx").on(t.userId, t.createdAt)],
);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
});
