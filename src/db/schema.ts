import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { FormDoc, StoredAnswer } from "@/lib/form";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  /** Empty for people who only use Google or GitHub. */
  passwordHash: text("password_hash"),
  /** Their permanent ids at Google and GitHub, once they have signed in that way. */
  googleId: text("google_id").unique(),
  githubId: text("github_id").unique(),
  /** AI requests left. New accounts start with 30. */
  credits: integer("credits").notNull().default(30),
  /** An id from lib/plans.ts. */
  plan: text("plan").notNull().default("free"),
  createdAt: createdAt(),
});

export const sessions = pgTable("sessions", {
  /** SHA-256 of the cookie token, so a database leak doesn't expose live sessions. */
  id: text("id").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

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

export const forms = pgTable(
  "forms",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    slug: text("slug").notNull().unique(),
    status: text("status", { enum: ["draft", "live", "closed"] }).notNull().default("draft"),
    doc: jsonb("doc").$type<FormDoc>().notNull(),
    /** Next changes the AI proposes, shown in the editor. */
    suggestions: jsonb("suggestions").$type<string[]>().notNull().default([]),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("forms_owner_idx").on(t.ownerId)],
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

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
});
