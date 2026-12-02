import type {
  BotToolId,
  FilesystemAccess,
  GroveRealtimeEvent,
  JsonValue,
  RuntimeDriver,
} from '@grove/shared';

/**
 * Architectural boundary for the Agent Runtime (implemented in Phase 3).
 * Isolates each bot execution inside a per-workspace persistent Linux environment
 * (OS process sandbox or Docker container) with enforced path-level permissions,
 * browser automation, shell execution, and hybrid memory read/write hooks.
 */
export interface SandboxSpec {
  readonly workspaceId: string;
  readonly botId: string;
  readonly runId: string;
  readonly driver: RuntimeDriver;
  readonly rootMountPath: string;
  readonly workingDirectory: string;
  readonly defaultFilesystemAccess: FilesystemAccess;
  readonly pathOverrides: ReadonlyArray<{
    readonly pathPrefix: string;
    readonly access: FilesystemAccess;
  }>;
  readonly allowedTools: readonly BotToolId[];
  readonly env: Readonly<Record<string, string>>;
  readonly cpuLimitMillicores: number;
  readonly memoryLimitMb: number;
}

export interface ShellExecutionResult {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
  readonly durationMs: number;
  readonly timedOut: boolean;
}

export interface ToolInvocationContext {
  readonly workspaceId: string;
  readonly botId: string;
  readonly runId: string;
  readonly signal: AbortSignal;
  emit(event: GroveRealtimeEvent): void;
}

export interface ToolDefinition<TInput extends JsonValue = JsonValue> {
  readonly id: BotToolId;
  readonly name: string;
  readonly description: string;
  readonly inputSchema: JsonValue;
  execute(input: TInput, ctx: ToolInvocationContext): Promise<JsonValue>;
}

export interface SandboxHandle {
  readonly processId: string;
  readonly spec: SandboxSpec;
  exec(command: string, options?: { readonly timeoutMs?: number; readonly cwd?: string }): Promise<ShellExecutionResult>;
  stop(reason?: string): Promise<void>;
}

export interface SandboxManager {
  acquire(spec: SandboxSpec): Promise<SandboxHandle>;
  release(processId: string): Promise<void>;
  getActiveCount(): number;
}
