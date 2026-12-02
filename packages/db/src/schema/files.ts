import {
  bigint,
  boolean,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './auth.js';
import { bots } from './bots.js';
import { filesystemAccessEnum } from './enums.js';
import { sharedComputers, workspaces } from './workspaces.js';

export const workspaceFiles = pgTable(
  'workspace_files',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    computerId: uuid('computer_id')
      .notNull()
      .references(() => sharedComputers.id, { onDelete: 'cascade' }),
    /** Normalized POSIX path relative to the shared computer root (no leading slash). */
    path: text('path').notNull(),
    name: text('name').notNull(),
    isDirectory: boolean('is_directory').notNull().default(false),
    mimeType: text('mime_type'),
    sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull().default(0),
    sha256: text('sha256'),
    lastModifiedByUserId: uuid('last_modified_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    lastModifiedByBotId: uuid('last_modified_by_bot_id').references(() => bots.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('workspace_files_workspace_path_unique_idx').on(table.workspaceId, table.path),
    index('workspace_files_computer_idx').on(table.computerId),
  ]
);

/**
 * Fine-grained path-prefix overrides on top of a bot's default `filesystemAccess`.
 * The runtime resolves the longest matching `pathPrefix` when authorizing read/write operations.
 */
export const filePermissions = pgTable(
  'file_permissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    botId: uuid('bot_id')
      .notNull()
      .references(() => bots.id, { onDelete: 'cascade' }),
    pathPrefix: text('path_prefix').notNull(),
    access: filesystemAccessEnum('access').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('file_permissions_workspace_bot_prefix_unique_idx').on(
      table.workspaceId,
      table.botId,
      table.pathPrefix
    ),
  ]
);

export type WorkspaceFileRecord = typeof workspaceFiles.$inferSelect;
export type NewWorkspaceFileRecord = typeof workspaceFiles.$inferInsert;
export type FilePermissionRecord = typeof filePermissions.$inferSelect;
