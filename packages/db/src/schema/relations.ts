import { relations } from 'drizzle-orm';
import { oauthAccounts, sessions, users } from './auth.js';
import { botRuns, bots, fileDiffs, transcriptEntries } from './bots.js';
import { filePermissions, workspaceFiles } from './files.js';
import { memoryChunks, memoryDocuments, memoryRevisions } from './memory.js';
import { routineExecutions, routines } from './routines.js';
import { connectedServices, usageLedger, workspaceApiKeys } from './usage.js';
import {
  sharedComputers,
  workspaceInvitations,
  workspaceMembers,
  workspaces,
} from './workspaces.js';

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  oauthAccounts: many(oauthAccounts),
  memberships: many(workspaceMembers),
  createdWorkspaces: many(workspaces),
  sentInvitations: many(workspaceInvitations),
  createdBots: many(bots),
  triggeredRuns: many(botRuns),
  createdRoutines: many(routines),
  editedMemoryDocuments: many(memoryDocuments),
  authoredMemoryRevisions: many(memoryRevisions),
  modifiedFiles: many(workspaceFiles),
  createdServices: many(connectedServices),
  createdApiKeys: many(workspaceApiKeys),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
  activeWorkspace: one(workspaces, {
    fields: [sessions.activeWorkspaceId],
    references: [workspaces.id],
  }),
}));

export const oauthAccountsRelations = relations(oauthAccounts, ({ one }) => ({
  user: one(users, {
    fields: [oauthAccounts.userId],
    references: [users.id],
  }),
}));

export const workspacesRelations = relations(workspaces, ({ one, many }) => ({
  createdBy: one(users, {
    fields: [workspaces.createdById],
    references: [users.id],
  }),
  sharedComputer: one(sharedComputers, {
    fields: [workspaces.id],
    references: [sharedComputers.workspaceId],
  }),
  members: many(workspaceMembers),
  invitations: many(workspaceInvitations),
  bots: many(bots),
  runs: many(botRuns),
  transcriptEntries: many(transcriptEntries),
  fileDiffs: many(fileDiffs),
  routines: many(routines),
  routineExecutions: many(routineExecutions),
  memoryDocuments: many(memoryDocuments),
  memoryChunks: many(memoryChunks),
  memoryRevisions: many(memoryRevisions),
  files: many(workspaceFiles),
  filePermissions: many(filePermissions),
  usageEntries: many(usageLedger),
  connectedServices: many(connectedServices),
  apiKeys: many(workspaceApiKeys),
}));

export const workspaceMembersRelations = relations(workspaceMembers, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [workspaceMembers.workspaceId],
    references: [workspaces.id],
  }),
  user: one(users, {
    fields: [workspaceMembers.userId],
    references: [users.id],
  }),
}));

export const workspaceInvitationsRelations = relations(workspaceInvitations, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [workspaceInvitations.workspaceId],
    references: [workspaces.id],
  }),
  invitedBy: one(users, {
    fields: [workspaceInvitations.invitedById],
    references: [users.id],
  }),
}));

export const sharedComputersRelations = relations(sharedComputers, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [sharedComputers.workspaceId],
    references: [workspaces.id],
  }),
  files: many(workspaceFiles),
}));

export const botsRelations = relations(bots, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [bots.workspaceId],
    references: [workspaces.id],
  }),
  createdBy: one(users, {
    fields: [bots.createdById],
    references: [users.id],
  }),
  runs: many(botRuns),
  transcriptEntries: many(transcriptEntries),
  routines: many(routines),
  ownedMemoryDocuments: many(memoryDocuments, { relationName: 'memoryDocumentOwnerBot' }),
  editedMemoryDocuments: many(memoryDocuments, { relationName: 'memoryDocumentEditorBot' }),
  memoryRevisions: many(memoryRevisions),
  modifiedFiles: many(workspaceFiles),
  filePermissions: many(filePermissions),
  usageEntries: many(usageLedger),
}));

export const botRunsRelations = relations(botRuns, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [botRuns.workspaceId],
    references: [workspaces.id],
  }),
  bot: one(bots, {
    fields: [botRuns.botId],
    references: [bots.id],
  }),
  routine: one(routines, {
    fields: [botRuns.routineId],
    references: [routines.id],
  }),
  triggeredByUser: one(users, {
    fields: [botRuns.triggeredByUserId],
    references: [users.id],
  }),
  transcriptEntries: many(transcriptEntries),
  fileDiffs: many(fileDiffs),
  memoryRevisions: many(memoryRevisions),
  routineExecutions: many(routineExecutions),
  usageEntries: many(usageLedger),
}));

export const transcriptEntriesRelations = relations(transcriptEntries, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [transcriptEntries.workspaceId],
    references: [workspaces.id],
  }),
  bot: one(bots, {
    fields: [transcriptEntries.botId],
    references: [bots.id],
  }),
  run: one(botRuns, {
    fields: [transcriptEntries.runId],
    references: [botRuns.id],
  }),
  fileDiffs: many(fileDiffs),
}));

export const fileDiffsRelations = relations(fileDiffs, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [fileDiffs.workspaceId],
    references: [workspaces.id],
  }),
  run: one(botRuns, {
    fields: [fileDiffs.runId],
    references: [botRuns.id],
  }),
  transcriptEntry: one(transcriptEntries, {
    fields: [fileDiffs.transcriptEntryId],
    references: [transcriptEntries.id],
  }),
}));

export const routinesRelations = relations(routines, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [routines.workspaceId],
    references: [workspaces.id],
  }),
  bot: one(bots, {
    fields: [routines.botId],
    references: [bots.id],
  }),
  createdBy: one(users, {
    fields: [routines.createdById],
    references: [users.id],
  }),
  executions: many(routineExecutions),
  runs: many(botRuns),
}));

export const routineExecutionsRelations = relations(routineExecutions, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [routineExecutions.workspaceId],
    references: [workspaces.id],
  }),
  routine: one(routines, {
    fields: [routineExecutions.routineId],
    references: [routines.id],
  }),
  run: one(botRuns, {
    fields: [routineExecutions.runId],
    references: [botRuns.id],
  }),
}));

export const memoryDocumentsRelations = relations(memoryDocuments, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [memoryDocuments.workspaceId],
    references: [workspaces.id],
  }),
  ownerBot: one(bots, {
    fields: [memoryDocuments.ownerBotId],
    references: [bots.id],
    relationName: 'memoryDocumentOwnerBot',
  }),
  lastEditedByUser: one(users, {
    fields: [memoryDocuments.lastEditedByUserId],
    references: [users.id],
  }),
  lastEditedByBot: one(bots, {
    fields: [memoryDocuments.lastEditedByBotId],
    references: [bots.id],
    relationName: 'memoryDocumentEditorBot',
  }),
  chunks: many(memoryChunks),
  revisions: many(memoryRevisions),
}));

export const memoryChunksRelations = relations(memoryChunks, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [memoryChunks.workspaceId],
    references: [workspaces.id],
  }),
  document: one(memoryDocuments, {
    fields: [memoryChunks.documentId],
    references: [memoryDocuments.id],
  }),
}));

export const memoryRevisionsRelations = relations(memoryRevisions, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [memoryRevisions.workspaceId],
    references: [workspaces.id],
  }),
  document: one(memoryDocuments, {
    fields: [memoryRevisions.documentId],
    references: [memoryDocuments.id],
  }),
  authorUser: one(users, {
    fields: [memoryRevisions.authorUserId],
    references: [users.id],
  }),
  authorBot: one(bots, {
    fields: [memoryRevisions.authorBotId],
    references: [bots.id],
  }),
  run: one(botRuns, {
    fields: [memoryRevisions.runId],
    references: [botRuns.id],
  }),
}));

export const workspaceFilesRelations = relations(workspaceFiles, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [workspaceFiles.workspaceId],
    references: [workspaces.id],
  }),
  computer: one(sharedComputers, {
    fields: [workspaceFiles.computerId],
    references: [sharedComputers.id],
  }),
  lastModifiedByUser: one(users, {
    fields: [workspaceFiles.lastModifiedByUserId],
    references: [users.id],
  }),
  lastModifiedByBot: one(bots, {
    fields: [workspaceFiles.lastModifiedByBotId],
    references: [bots.id],
  }),
}));

export const filePermissionsRelations = relations(filePermissions, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [filePermissions.workspaceId],
    references: [workspaces.id],
  }),
  bot: one(bots, {
    fields: [filePermissions.botId],
    references: [bots.id],
  }),
}));

export const usageLedgerRelations = relations(usageLedger, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [usageLedger.workspaceId],
    references: [workspaces.id],
  }),
  bot: one(bots, {
    fields: [usageLedger.botId],
    references: [bots.id],
  }),
  run: one(botRuns, {
    fields: [usageLedger.runId],
    references: [botRuns.id],
  }),
}));

export const connectedServicesRelations = relations(connectedServices, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [connectedServices.workspaceId],
    references: [workspaces.id],
  }),
  createdBy: one(users, {
    fields: [connectedServices.createdById],
    references: [users.id],
  }),
}));

export const workspaceApiKeysRelations = relations(workspaceApiKeys, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [workspaceApiKeys.workspaceId],
    references: [workspaces.id],
  }),
  createdBy: one(users, {
    fields: [workspaceApiKeys.createdById],
    references: [users.id],
  }),
}));
