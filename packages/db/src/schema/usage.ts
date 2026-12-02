import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { JsonObject } from '@grove/shared';
import { users } from './auth.js';
import { botRuns, bots } from './bots.js';
import { connectedServiceProviderEnum, usageOperationEnum } from './enums.js';
import { workspaces } from './workspaces.js';

export const usageLedger = pgTable(
  'usage_ledger',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    botId: uuid('bot_id').references(() => bots.id, { onDelete: 'set null' }),
    runId: uuid('run_id').references(() => botRuns.id, { onDelete: 'set null' }),
    provider: text('provider').notNull(),
    model: text('model').notNull(),
    operation: usageOperationEnum('operation').notNull().default('chat_completion'),
    inputTokens: integer('input_tokens').notNull().default(0),
    outputTokens: integer('output_tokens').notNull().default(0),
    cachedTokens: integer('cached_tokens').notNull().default(0),
    /** Stored in microcents (1 USD = 100,000,000 microcents) for exact aggregation. */
    costMicrocents: bigint('cost_microcents', { mode: 'number' }).notNull().default(0),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('usage_ledger_workspace_recorded_idx').on(table.workspaceId, table.recordedAt),
    index('usage_ledger_bot_recorded_idx').on(table.botId, table.recordedAt),
    index('usage_ledger_run_idx').on(table.runId),
  ]
);

export const connectedServices = pgTable(
  'connected_services',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    provider: connectedServiceProviderEnum('provider').notNull(),
    label: text('label').notNull(),
    /** Non-secret configuration (e.g. repository slug, webhook URL, MCP endpoint). */
    config: jsonb('config').$type<JsonObject>().notNull().default({}),
    /** AES-256-GCM ciphertext (`iv:authTag:ciphertext` base64) for API tokens or secrets. */
    encryptedCredentials: text('encrypted_credentials'),
    enabled: boolean('enabled').notNull().default(true),
    createdById: uuid('created_by_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('connected_services_workspace_provider_idx').on(table.workspaceId, table.provider),
  ]
);

export const workspaceApiKeys = pgTable(
  'workspace_api_keys',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    keyPrefix: text('key_prefix').notNull(),
    keyHash: text('key_hash').notNull(),
    createdById: uuid('created_by_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('workspace_api_keys_key_hash_unique_idx').on(table.keyHash),
    index('workspace_api_keys_workspace_idx').on(table.workspaceId),
  ]
);

export type UsageLedgerRecord = typeof usageLedger.$inferSelect;
export type NewUsageLedgerRecord = typeof usageLedger.$inferInsert;
export type ConnectedServiceRecord = typeof connectedServices.$inferSelect;
export type WorkspaceApiKeyRecord = typeof workspaceApiKeys.$inferSelect;
