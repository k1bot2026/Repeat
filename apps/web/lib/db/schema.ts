/**
 * Drizzle ORM schema — v1 application tables + Better Auth tables.
 *
 * Auth tables (users, sessions, accounts, verifications) are added in TASK-012.
 * The Drizzle adapter reads these table definitions so that Better Auth can perform
 * queries through our existing postgres-js connection pool.
 *
 * NOTE on FK constraints:
 * The user_id columns on automations, connections, and audit_logs initially have
 * no `.references()` — the FK constraint is added via migration 0002 in TASK-012.
 *
 * All timestamps are timestamptz (with time zone) stored in UTC.
 * IDs are uuid v4 — Better Auth is configured with `advanced.database.generateId: "uuid"`
 * to match this convention.
 * Money is stored as integer cents (no payments in PoC, but stay consistent).
 */

import { relations, sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  boolean,
  jsonb,
  timestamp,
  integer,
  customType,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Better Auth tables — users, sessions, accounts, verifications
//
// These table definitions mirror the schema that Better Auth expects.
// The Drizzle adapter is pointed at our `db` instance plus this schema object
// so that all auth queries share our connection pool.
// IDs are uuid (text column holding a UUID string — Better Auth stores UUIDs as text).
// ---------------------------------------------------------------------------

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const accounts = pgTable("accounts", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const verifications = pgTable("verifications", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// Inferred types for auth tables
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;
export type Account = typeof accounts.$inferSelect;
export type NewAccount = typeof accounts.$inferInsert;
export type Verification = typeof verifications.$inferSelect;
export type NewVerification = typeof verifications.$inferInsert;

// ---------------------------------------------------------------------------
// Custom type: inet (PostgreSQL native, not in Drizzle's built-in set)
// ---------------------------------------------------------------------------

/**
 * PostgreSQL `inet` column for storing IP addresses (IPv4 and IPv6).
 * Drizzle does not provide a built-in `inet` type, so we declare a custom one.
 * At the JS level the value is a plain string (e.g. "192.168.1.1").
 */
const inetType = customType<{ data: string; driverData: string }>({
  dataType() {
    return "inet";
  },
});

// ---------------------------------------------------------------------------
// automations — user-facing "automatiseringen"
// ---------------------------------------------------------------------------

export const automations = pgTable("automations", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),

  // user_id references users.id — FK constraint added via migration 0002 (TASK-012).
  // Using text to match Better Auth's users.id column type (text holding UUID string).
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),

  name: text("name").notNull(),

  // Matches the template library key (e.g. 'email-triage')
  templateId: text("template_id").notNull(),

  // User-supplied configuration, validated against the template's Zod schema at write time
  config: jsonb("config").notNull(),

  // Reference to the corresponding n8n workflow; null until the workflow is created in n8n
  n8nWorkflowId: text("n8n_workflow_id"),

  // 'draft' | 'active' | 'paused' | 'error'
  status: text("status").notNull(),

  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  nextRunAt: timestamp("next_run_at", { withTimezone: true }),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),

  // Soft-delete: non-null when the record is logically deleted.
  // Hard-deletes are avoided so audit trails remain intact.
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

// ---------------------------------------------------------------------------
// runs — execution log per automation run
// ---------------------------------------------------------------------------

export const runs = pgTable(
  "runs",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),

    // FK to automations.id — cascade delete (runs are meaningless without the parent)
    automationId: uuid("automation_id")
      .notNull()
      .references(() => automations.id, { onDelete: "cascade" }),

    // Reference to the n8n execution; null if n8n hasn't acknowledged the run yet
    n8nExecutionId: text("n8n_execution_id"),

    // 'running' | 'success' | 'failed' | 'cancelled'
    status: text("status").notNull(),

    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),

    // Wall-clock duration in milliseconds
    durationMs: integer("duration_ms"),

    // User-friendly Dutch error message for the dashboard
    errorMessage: text("error_message"),

    // Raw n8n error payload for internal debugging
    errorDetails: jsonb("error_details"),

    // How many items were processed (e.g. emails handled, rows inserted)
    itemsProcessed: integer("items_processed"),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Unique constraint that makes upsert-by-(automation_id, n8n_execution_id) safe and
    // idempotent. On-demand sync calls upsertRunFromExecution on every page load; without
    // this constraint duplicate rows would accumulate for the same n8n execution.
    uniqueIndex("runs_automation_n8n_execution_unique").on(
      table.automationId,
      table.n8nExecutionId,
    ),
  ],
);

// ---------------------------------------------------------------------------
// connections — OAuth connections to external services
// ---------------------------------------------------------------------------

export const connections = pgTable("connections", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),

  // user_id references users.id — FK constraint added via migration 0002 (TASK-012).
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),

  // 'gmail' | 'outlook' | 'google-sheets' | ...
  provider: text("provider").notNull(),

  // Human-readable account identifier shown in the UI (e.g. user@example.com)
  accountIdentifier: text("account_identifier"),

  // Reference to the encrypted credential stored in n8n
  n8nCredentialId: text("n8n_credential_id"),

  // 'active' | 'expired' | 'revoked'
  status: text("status").notNull(),

  /**
   * Encrypted token metadata — added in TASK-014 (migration 0003).
   * Shape (for Gmail): { iv, authTag, accessTokenCiphertext, refreshTokenCiphertext, expiresAt }
   * All crypto values are hex-encoded. This flexible jsonb column also supports future providers.
   * Option A chosen over dedicated columns: one migration, forward-compatible structure.
   */
  metadata: jsonb("metadata"),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// audit_logs — internal log for debugging and future compliance (GDPR)
// ---------------------------------------------------------------------------

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),

  // Nullable: system-initiated events may not have a user context.
  // FK to users.id — set null on delete to preserve audit trail.
  userId: text("user_id").references(() => users.id, { onDelete: "set null" }),

  // Action identifier (e.g. 'automation.created', 'connection.revoked')
  action: text("action").notNull(),

  // The type of resource acted upon (e.g. 'automation', 'connection')
  resourceType: text("resource_type"),

  // The ID of the resource (uuid as text to stay flexible across entity types)
  resourceId: text("resource_id"),

  // Arbitrary structured data for the event
  metadata: jsonb("metadata"),

  // Request IP address — stored as PostgreSQL `inet` for future geo/compliance use
  ipAddress: inetType("ip_address"),

  userAgent: text("user_agent"),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// Relations
// ---------------------------------------------------------------------------

/**
 * Drizzle relations are used for query builder joins.
 */

// Auth table relations
export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  accounts: many(accounts),
  automations: many(automations),
  connections: many(connections),
  auditLogs: many(auditLogs),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export const accountsRelations = relations(accounts, ({ one }) => ({
  user: one(users, {
    fields: [accounts.userId],
    references: [users.id],
  }),
}));

// Application table relations
export const automationsRelations = relations(automations, ({ one, many }) => ({
  user: one(users, {
    fields: [automations.userId],
    references: [users.id],
  }),
  runs: many(runs),
}));

export const runsRelations = relations(runs, ({ one }) => ({
  automation: one(automations, {
    fields: [runs.automationId],
    references: [automations.id],
  }),
}));

export const connectionsRelations = relations(connections, ({ one }) => ({
  user: one(users, {
    fields: [connections.userId],
    references: [users.id],
  }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  user: one(users, {
    fields: [auditLogs.userId],
    references: [users.id],
  }),
}));

// ---------------------------------------------------------------------------
// Inferred types — use these in application code instead of raw table types
// ---------------------------------------------------------------------------

export type Automation = typeof automations.$inferSelect;
export type NewAutomation = typeof automations.$inferInsert;

export type Run = typeof runs.$inferSelect;
export type NewRun = typeof runs.$inferInsert;

export type Connection = typeof connections.$inferSelect;
export type NewConnection = typeof connections.$inferInsert;

export type AuditLog = typeof auditLogs.$inferSelect;
export type NewAuditLog = typeof auditLogs.$inferInsert;
