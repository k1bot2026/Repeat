-- Migration 0002: FK constraints from application tables to users (TASK-012)
--
-- Adds foreign key constraints from automations.user_id, connections.user_id,
-- and audit_logs.user_id to users.id.
--
-- Also changes user_id columns from uuid to text to match Better Auth's
-- users.id column type (text holding UUID v4 strings).
--
-- Run AFTER migration 0001 (which creates the users table).

--> statement-breakpoint
-- Step 1: Change automations.user_id from uuid to text (to match users.id text type)
ALTER TABLE "automations" ALTER COLUMN "user_id" TYPE text USING "user_id"::text;
--> statement-breakpoint
-- Step 2: Change connections.user_id from uuid to text
ALTER TABLE "connections" ALTER COLUMN "user_id" TYPE text USING "user_id"::text;
--> statement-breakpoint
-- Step 3: Change audit_logs.user_id from uuid to text
ALTER TABLE "audit_logs" ALTER COLUMN "user_id" TYPE text USING "user_id"::text;
--> statement-breakpoint
-- Step 4: Add FK constraint on automations.user_id → users.id (cascade delete)
ALTER TABLE "automations" ADD CONSTRAINT "automations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
-- Step 5: Add FK constraint on connections.user_id → users.id (cascade delete)
ALTER TABLE "connections" ADD CONSTRAINT "connections_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
-- Step 6: Add FK constraint on audit_logs.user_id → users.id (set null on delete)
-- Audit logs are preserved for compliance even when the user is deleted.
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
-- Indexes for common query patterns
CREATE INDEX "automations_user_id_idx" ON "automations" ("user_id");
--> statement-breakpoint
CREATE INDEX "connections_user_id_idx" ON "connections" ("user_id");
--> statement-breakpoint
CREATE INDEX "audit_logs_user_id_idx" ON "audit_logs" ("user_id");
