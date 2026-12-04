import { z } from 'zod';

export const workspaceRoleSchema = z.enum(['owner', 'editor', 'viewer']);
export type WorkspaceRole = z.infer<typeof workspaceRoleSchema>;

export const botStatusSchema = z.enum(['idle', 'running', 'paused', 'error', 'archived']);
export type BotStatus = z.infer<typeof botStatusSchema>;

export const filesystemAccessSchema = z.enum(['none', 'read', 'read_write']);
export type FilesystemAccess = z.infer<typeof filesystemAccessSchema>;

export const botToolIdSchema = z.enum([
  'shell',
  'browser',
  'file_read',
  'file_write',
  'memory_read',
  'memory_write',
  'memory_search',
  'connected_service',
]);
export type BotToolId = z.infer<typeof botToolIdSchema>;

export const runTriggerTypeSchema = z.enum(['manual', 'cron', 'event', 'agent_handoff']);
export type RunTriggerType = z.infer<typeof runTriggerTypeSchema>;

export const runStatusSchema = z.enum(['queued', 'running', 'completed', 'failed', 'cancelled']);
export type RunStatus = z.infer<typeof runStatusSchema>;

export const transcriptEntryKindSchema = z.enum([
  'user_message',
  'assistant_message',
  'thinking',
  'tool_call',
  'tool_result',
  'file_diff',
  'memory_write',
  'system_event',
  'error',
]);
export type TranscriptEntryKind = z.infer<typeof transcriptEntryKindSchema>;

export const fileDiffOperationSchema = z.enum(['create', 'modify', 'delete', 'rename']);
export type FileDiffOperation = z.infer<typeof fileDiffOperationSchema>;

export const routineTriggerTypeSchema = z.enum(['cron', 'event']);
export type RoutineTriggerType = z.infer<typeof routineTriggerTypeSchema>;

export const memoryScopeSchema = z.enum(['workspace_shared', 'bot_private']);
export type MemoryScope = z.infer<typeof memoryScopeSchema>;

export const runtimeDriverSchema = z.enum(['process', 'docker']);
export type RuntimeDriver = z.infer<typeof runtimeDriverSchema>;

export const computerStatusSchema = z.enum(['provisioning', 'running', 'stopped', 'error']);
export type ComputerStatus = z.infer<typeof computerStatusSchema>;

export const connectedServiceProviderSchema = z.enum([
  'github',
  'linear',
  'slack',
  'webhook',
  'mcp',
]);
export type ConnectedServiceProvider = z.infer<typeof connectedServiceProviderSchema>;

/**
 * Recursive JSON value type used for structured tool inputs, tool outputs,
 * and service configuration payloads without ever resorting to `any`.
 */
export type JsonPrimitive = string | number | boolean | null;
export type JsonObject = { [key: string]: JsonValue };
export type JsonArray = JsonValue[];
export type JsonValue = JsonPrimitive | JsonObject | JsonArray;

export interface ApiErrorEnvelope {
  readonly code: string;
  readonly message: string;
  readonly details?: Record<string, string[]>;
  readonly requestId: string;
}
