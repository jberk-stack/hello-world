import {
  type AnyPgColumn,
  bigint,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { BotToolId, JsonValue } from '@grove/shared';
import { users } from './auth.js';
import {
  botStatusEnum,
  fileDiffOperationEnum,
  filesystemAccessEnum,
  runStatusEnum,
  runTriggerTypeEnum,
  transcriptEntryKindEnum,
} from './enums.js';
import { routines } from './routines.js';
import { workspaces } from './workspaces.js';

export const bots = pgTable(
  'bots',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    handle: text('handle').notNull(),
    avatarSeed: text('avatar_seed').notNull(),
    description: text('description').notNull().default(''),
    systemPrompt: text('system_prompt').notNull(),
    model: text('model').notNull().default('grok-3'),
    temperature: real('temperature').notNull().default(0.2),
    maxStepsPerRun: integer('max_steps_per_run').notNull().default(25),
    status: botStatusEnum('status').notNull().default('idle'),
    filesystemAccess: filesystemAccessEnum('filesystem_access').notNull().default('read_write'),
    workingDirectory: text('working_directory').notNull().default('/workspace'),
    allowedTools: jsonb('allowed_tools').$type<BotToolId[]>().notNull().default([
      'shell',
      'file_read',
      'file_write',
      'memory_read',
      'memory_write',
      'memory_search',
    ]),
    envVarKeys: jsonb('env_var_keys').$type<string[]>().notNull().default([]),
    createdById: uuid('created_by_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    lastActiveAt: timestamp('last_active_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('bots_workspace_slug_unique_idx').on(table.workspaceId, table.slug),
    uniqueIndex('bots_workspace_handle_unique_idx').on(table.workspaceId, table.handle),
    index('bots_workspace_status_idx').on(table.workspaceId, table.status),
  ]
);

export const botRuns = pgTable(
  'bot_runs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    botId: uuid('bot_id')
      .notNull()
      .references(() => bots.id, { onDelete: 'cascade' }),
    routineId: uuid('routine_id').references((): AnyPgColumn => routines.id, {
      onDelete: 'set null',
    }),
    triggeredByUserId: uuid('triggered_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    triggerType: runTriggerTypeEnum('trigger_type').notNull().default('manual'),
    status: runStatusEnum('status').notNull().default('queued'),
    inputPrompt: text('input_prompt').notNull(),
    summary: text('summary'),
    errorMessage: text('error_message'),
    sandboxProcessId: text('sandbox_process_id'),
    inputTokens: integer('input_tokens').notNull().default(0),
    outputTokens: integer('output_tokens').notNull().default(0),
    cachedTokens: integer('cached_tokens').notNull().default(0),
    /** Stored in microcents (1 USD = 100,000,000 microcents) to avoid floating-point drift. */
    costMicrocents: bigint('cost_microcents', { mode: 'number' }).notNull().default(0),
    startedAt: timestamp('started_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('bot_runs_workspace_created_idx').on(table.workspaceId, table.createdAt),
    index('bot_runs_bot_created_idx').on(table.botId, table.createdAt),
    index('bot_runs_status_idx').on(table.status),
  ]
);

export const transcriptEntries = pgTable(
  'transcript_entries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    botId: uuid('bot_id')
      .notNull()
      .references(() => bots.id, { onDelete: 'cascade' }),
    runId: uuid('run_id')
      .notNull()
      .references(() => botRuns.id, { onDelete: 'cascade' }),
    sequence: integer('sequence').notNull(),
    kind: transcriptEntryKindEnum('kind').notNull(),
    content: text('content').notNull().default(''),
    toolName: text('tool_name'),
    toolCallId: text('tool_call_id'),
    toolInput: jsonb('tool_input').$type<JsonValue>(),
    toolOutput: jsonb('tool_output').$type<JsonValue>(),
    durationMs: integer('duration_ms'),
    tokenCount: integer('token_count'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('transcript_entries_run_sequence_unique_idx').on(table.runId, table.sequence),
    index('transcript_entries_bot_created_idx').on(table.botId, table.createdAt),
  ]
);

export const fileDiffs = pgTable(
  'file_diffs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    runId: uuid('run_id')
      .notNull()
      .references(() => botRuns.id, { onDelete: 'cascade' }),
    transcriptEntryId: uuid('transcript_entry_id').references(() => transcriptEntries.id, {
      onDelete: 'set null',
    }),
    filePath: text('file_path').notNull(),
    operation: fileDiffOperationEnum('operation').notNull(),
    previousPath: text('previous_path'),
    unifiedDiff: text('unified_diff').notNull(),
    linesAdded: integer('lines_added').notNull().default(0),
    linesRemoved: integer('lines_removed').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('file_diffs_run_id_idx').on(table.runId),
    index('file_diffs_workspace_path_idx').on(table.workspaceId, table.filePath),
  ]
);

export type BotRecord = typeof bots.$inferSelect;
export type NewBotRecord = typeof bots.$inferInsert;
export type BotRunRecord = typeof botRuns.$inferSelect;
export type NewBotRunRecord = typeof botRuns.$inferInsert;
export type TranscriptEntryRecord = typeof transcriptEntries.$inferSelect;
export type FileDiffRecord = typeof fileDiffs.$inferSelect;
