import { pgEnum } from 'drizzle-orm/pg-core';

export const oauthProviderEnum = pgEnum('oauth_provider', ['github', 'google']);

export const workspaceRoleEnum = pgEnum('workspace_role', ['owner', 'editor', 'viewer']);

export const runtimeDriverEnum = pgEnum('runtime_driver', ['process', 'docker']);

export const computerStatusEnum = pgEnum('computer_status', [
  'provisioning',
  'running',
  'stopped',
  'error',
]);

export const botStatusEnum = pgEnum('bot_status', [
  'idle',
  'running',
  'paused',
  'error',
  'archived',
]);

export const filesystemAccessEnum = pgEnum('filesystem_access', ['none', 'read', 'read_write']);

export const runTriggerTypeEnum = pgEnum('run_trigger_type', [
  'manual',
  'cron',
  'event',
  'agent_handoff',
]);

export const runStatusEnum = pgEnum('run_status', [
  'queued',
  'running',
  'completed',
  'failed',
  'cancelled',
]);

export const transcriptEntryKindEnum = pgEnum('transcript_entry_kind', [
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

export const fileDiffOperationEnum = pgEnum('file_diff_operation', [
  'create',
  'modify',
  'delete',
  'rename',
]);

export const routineTriggerTypeEnum = pgEnum('routine_trigger_type', ['cron', 'event']);

export const routineExecutionStatusEnum = pgEnum('routine_execution_status', [
  'scheduled',
  'dispatched',
  'skipped',
  'failed',
]);

export const memoryScopeEnum = pgEnum('memory_scope', ['workspace_shared', 'bot_private']);

export const usageOperationEnum = pgEnum('usage_operation', [
  'chat_completion',
  'embedding',
  'tool_execution',
]);

export const connectedServiceProviderEnum = pgEnum('connected_service_provider', [
  'github',
  'linear',
  'slack',
  'webhook',
  'mcp',
]);
