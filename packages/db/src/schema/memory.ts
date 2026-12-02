import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  vector,
} from 'drizzle-orm/pg-core';
import { users } from './auth.js';
import { botRuns, bots } from './bots.js';
import { memoryScopeEnum } from './enums.js';
import { workspaces } from './workspaces.js';

/**
 * Tradeoff: Markdown documents are stored canonically in PostgreSQL (synchronized to
 * the shared computer mount) alongside chunked 1536-dim pgvector embeddings. This gives
 * atomic versioning, attribution (user vs bot), optimistic concurrency via `version`,
 * and hybrid full-text + semantic retrieval in one ACID transaction.
 */
export const memoryDocuments = pgTable(
  'memory_documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    /** Relative markdown path such as `memory.md` or `bots/atlas/notes.md`. */
    path: text('path').notNull(),
    title: text('title').notNull(),
    scope: memoryScopeEnum('scope').notNull().default('workspace_shared'),
    ownerBotId: uuid('owner_bot_id').references(() => bots.id, { onDelete: 'cascade' }),
    content: text('content').notNull().default(''),
    contentHash: text('content_hash').notNull(),
    version: integer('version').notNull().default(1),
    lastEditedByUserId: uuid('last_edited_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    lastEditedByBotId: uuid('last_edited_by_bot_id').references(() => bots.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('memory_documents_workspace_path_unique_idx').on(table.workspaceId, table.path),
    index('memory_documents_owner_bot_idx').on(table.ownerBotId),
  ]
);

export const memoryChunks = pgTable(
  'memory_chunks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    documentId: uuid('document_id')
      .notNull()
      .references(() => memoryDocuments.id, { onDelete: 'cascade' }),
    chunkIndex: integer('chunk_index').notNull(),
    heading: text('heading'),
    content: text('content').notNull(),
    tokenCount: integer('token_count').notNull().default(0),
    embedding: vector('embedding', { dimensions: 1536 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('memory_chunks_document_chunk_unique_idx').on(
      table.documentId,
      table.chunkIndex
    ),
    index('memory_chunks_workspace_idx').on(table.workspaceId),
    index('memory_chunks_embedding_hnsw_idx').using(
      'hnsw',
      table.embedding.op('vector_cosine_ops')
    ),
  ]
);

export const memoryRevisions = pgTable(
  'memory_revisions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    documentId: uuid('document_id')
      .notNull()
      .references(() => memoryDocuments.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    diffSummary: text('diff_summary').notNull().default(''),
    previousContent: text('previous_content').notNull(),
    newContent: text('new_content').notNull(),
    authorUserId: uuid('author_user_id').references(() => users.id, { onDelete: 'set null' }),
    authorBotId: uuid('author_bot_id').references(() => bots.id, { onDelete: 'set null' }),
    runId: uuid('run_id').references(() => botRuns.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('memory_revisions_document_version_unique_idx').on(
      table.documentId,
      table.version
    ),
    index('memory_revisions_author_bot_idx').on(table.authorBotId),
  ]
);

export type MemoryDocumentRecord = typeof memoryDocuments.$inferSelect;
export type NewMemoryDocumentRecord = typeof memoryDocuments.$inferInsert;
export type MemoryChunkRecord = typeof memoryChunks.$inferSelect;
export type MemoryRevisionRecord = typeof memoryRevisions.$inferSelect;
