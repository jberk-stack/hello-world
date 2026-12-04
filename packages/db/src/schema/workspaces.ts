import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './auth.js';
import { computerStatusEnum, runtimeDriverEnum, workspaceRoleEnum } from './enums.js';

export const workspaces = pgTable(
  'workspaces',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    monthlyBudgetCents: integer('monthly_budget_cents'),
    createdById: uuid('created_by_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('workspaces_slug_unique_idx').on(table.slug)]
);

export const workspaceMembers = pgTable(
  'workspace_members',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: workspaceRoleEnum('role').notNull().default('editor'),
    joinedAt: timestamp('joined_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('workspace_members_workspace_user_unique_idx').on(
      table.workspaceId,
      table.userId
    ),
    index('workspace_members_user_id_idx').on(table.userId),
  ]
);

export const workspaceInvitations = pgTable(
  'workspace_invitations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    role: workspaceRoleEnum('role').notNull().default('editor'),
    tokenHash: text('token_hash').notNull(),
    invitedById: uuid('invited_by_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('workspace_invitations_token_hash_unique_idx').on(table.tokenHash),
    index('workspace_invitations_workspace_email_idx').on(table.workspaceId, table.email),
  ]
);

/**
 * One persistent Linux environment per workspace, shared across all bots in that workspace
 * with per-bot path permissions enforced by the runtime supervisor.
 */
export const sharedComputers = pgTable(
  'shared_computers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    hostname: text('hostname').notNull(),
    runtimeDriver: runtimeDriverEnum('runtime_driver').notNull().default('process'),
    containerId: text('container_id'),
    rootMountPath: text('root_mount_path').notNull(),
    status: computerStatusEnum('status').notNull().default('provisioning'),
    cpuLimitMillicores: integer('cpu_limit_millicores').notNull().default(2000),
    memoryLimitMb: integer('memory_limit_mb').notNull().default(4096),
    diskQuotaGb: integer('disk_quota_gb').notNull().default(20),
    lastHeartbeatAt: timestamp('last_heartbeat_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('shared_computers_workspace_unique_idx').on(table.workspaceId)]
);

export type WorkspaceRecord = typeof workspaces.$inferSelect;
export type NewWorkspaceRecord = typeof workspaces.$inferInsert;
export type WorkspaceMemberRecord = typeof workspaceMembers.$inferSelect;
export type WorkspaceInvitationRecord = typeof workspaceInvitations.$inferSelect;
export type SharedComputerRecord = typeof sharedComputers.$inferSelect;
