import { boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { FormDoc, StoredAnswer } from "@/lib/form";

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
  createdAt: createdAt(),
});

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
  createdAt: createdAt(),
});

export const orgMembers = pgTable(
  "org_members",
  {
    orgId: uuid("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    /** Owners also manage the people and the organization itself. */
    role: text("role", { enum: ["owner", "member"] }).notNull().default("member"),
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
