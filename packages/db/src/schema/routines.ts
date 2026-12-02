import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import type { JsonValue } from '@grove/shared';
import { users } from './auth.js';
import { botRuns, bots } from './bots.js';
import { routineExecutionStatusEnum, routineTriggerTypeEnum } from './enums.js';
import { workspaces } from './workspaces.js';

export const routines = pgTable(
  'routines',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    botId: uuid('bot_id')
      .notNull()
      .references(() => bots.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    /** Original natural-language specification entered in the Routine Builder, if any. */
    naturalLanguageSpec: text('natural_language_spec'),
    triggerType: routineTriggerTypeEnum('trigger_type').notNull(),
    cronExpression: text('cron_expression'),
    timezone: text('timezone').notNull().default('UTC'),
    /** Event filter pattern such as `github.pr.opened` or `computer.file_changed:/reports/*`. */
    eventPattern: text('event_pattern'),
    promptTemplate: text('prompt_template').notNull(),
    enabled: boolean('enabled').notNull().default(true),
    nextRunAt: timestamp('next_run_at', { withTimezone: true }),
    lastRunAt: timestamp('last_run_at', { withTimezone: true }),
    createdById: uuid('created_by_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('routines_workspace_enabled_idx').on(table.workspaceId, table.enabled),
    index('routines_next_run_at_idx').on(table.nextRunAt),
    index('routines_bot_id_idx').on(table.botId),
  ]
);

export const routineExecutions = pgTable(
  'routine_executions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    routineId: uuid('routine_id')
      .notNull()
      .references(() => routines.id, { onDelete: 'cascade' }),
    runId: uuid('run_id').references(() => botRuns.id, { onDelete: 'set null' }),
    status: routineExecutionStatusEnum('status').notNull().default('scheduled'),
    triggerPayload: jsonb('trigger_payload').$type<JsonValue>(),
    errorMessage: text('error_message'),
    scheduledFor: timestamp('scheduled_for', { withTimezone: true }).notNull(),
    dispatchedAt: timestamp('dispatched_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('routine_executions_routine_scheduled_idx').on(table.routineId, table.scheduledFor),
    index('routine_executions_status_idx').on(table.status),
  ]
);

export type RoutineRecord = typeof routines.$inferSelect;
export type NewRoutineRecord = typeof routines.$inferInsert;
export type RoutineExecutionRecord = typeof routineExecutions.$inferSelect;
