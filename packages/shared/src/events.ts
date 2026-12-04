import type {
  BotStatus,
  FileDiffOperation,
  JsonValue,
  RunStatus,
  TranscriptEntryKind,
} from './types.js';

/**
 * Tradeoff: A single discriminated union drives both Server-Sent Events (one-way run streams)
 * and WebSockets (bidirectional workspace presence, cancellation, and live transcript feed).
 * Sharing the exact envelope ensures the SvelteKit client decodes both transports through one parser.
 */
interface BaseRealtimeEvent<TType extends string, TPayload> {
  readonly id: string;
  readonly type: TType;
  readonly workspaceId: string;
  readonly timestamp: string;
  readonly payload: TPayload;
}

export type TokenDeltaEvent = BaseRealtimeEvent<
  'run.token_delta',
  {
    readonly runId: string;
    readonly botId: string;
    readonly entryId: string;
    readonly sequence: number;
    readonly kind: Extract<TranscriptEntryKind, 'assistant_message' | 'thinking'>;
    readonly delta: string;
  }
>;

export type ToolCallEvent = BaseRealtimeEvent<
  'run.tool_call',
  {
    readonly runId: string;
    readonly botId: string;
    readonly entryId: string;
    readonly sequence: number;
    readonly toolCallId: string;
    readonly toolName: string;
    readonly input: JsonValue;
  }
>;

export type ToolResultEvent = BaseRealtimeEvent<
  'run.tool_result',
  {
    readonly runId: string;
    readonly botId: string;
    readonly entryId: string;
    readonly sequence: number;
    readonly toolCallId: string;
    readonly toolName: string;
    readonly output: JsonValue;
    readonly durationMs: number;
    readonly isError: boolean;
  }
>;

export type FileDiffEvent = BaseRealtimeEvent<
  'run.file_diff',
  {
    readonly runId: string;
    readonly botId: string;
    readonly diffId: string;
    readonly filePath: string;
    readonly operation: FileDiffOperation;
    readonly unifiedDiff: string;
    readonly linesAdded: number;
    readonly linesRemoved: number;
  }
>;

export type RunStatusEvent = BaseRealtimeEvent<
  'run.status',
  {
    readonly runId: string;
    readonly botId: string;
    readonly status: RunStatus;
    readonly inputTokens: number;
    readonly outputTokens: number;
    readonly costMicrocents: number;
    readonly errorMessage?: string;
  }
>;

export type BotStatusEvent = BaseRealtimeEvent<
  'bot.status',
  {
    readonly botId: string;
    readonly status: BotStatus;
    readonly activeRunId?: string;
  }
>;

export type MemoryUpdatedEvent = BaseRealtimeEvent<
  'memory.updated',
  {
    readonly documentId: string;
    readonly path: string;
    readonly version: number;
    readonly authorBotId?: string;
    readonly authorUserId?: string;
  }
>;

export type ComputerFileChangedEvent = BaseRealtimeEvent<
  'computer.file_changed',
  {
    readonly path: string;
    readonly operation: FileDiffOperation;
    readonly sizeBytes: number;
    readonly actorBotId?: string;
    readonly actorUserId?: string;
  }
>;

export type HeartbeatEvent = BaseRealtimeEvent<
  'system.heartbeat',
  {
    readonly serverTime: string;
  }
>;

export type GroveRealtimeEvent =
  | TokenDeltaEvent
  | ToolCallEvent
  | ToolResultEvent
  | FileDiffEvent
  | RunStatusEvent
  | BotStatusEvent
  | MemoryUpdatedEvent
  | ComputerFileChangedEvent
  | HeartbeatEvent;

export type GroveClientCommand =
  | {
      readonly type: 'subscribe';
      readonly channels: ReadonlyArray<`workspace:${string}` | `run:${string}` | `bot:${string}`>;
    }
  | {
      readonly type: 'unsubscribe';
      readonly channels: ReadonlyArray<`workspace:${string}` | `run:${string}` | `bot:${string}`>;
    }
  | {
      readonly type: 'run.cancel';
      readonly runId: string;
    }
  | {
      readonly type: 'ping';
    };
