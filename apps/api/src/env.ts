import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_DRIVER: z.enum(['postgres', 'neon']).default('postgres'),
  DATABASE_URL: z
    .string()
    .min(1)
    .default('postgresql://grove:grove@localhost:5432/grove'),
  API_HOST: z.string().min(1).default('0.0.0.0'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  WEB_ORIGIN: z.string().url().default('http://localhost:5173'),
  SESSION_COOKIE_NAME: z.string().min(1).default('grove_session'),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  CREDENTIALS_ENCRYPTION_KEY: z.string().default(''),
  XAI_API_KEY: z.string().default(''),
  XAI_BASE_URL: z.string().url().default('https://api.x.ai/v1'),
  DEFAULT_GROK_MODEL: z.string().min(1).default('grok-3'),
  EMBEDDING_API_KEY: z.string().default(''),
  EMBEDDING_BASE_URL: z.string().url().default('https://api.openai.com/v1'),
  EMBEDDING_MODEL: z.string().min(1).default('text-embedding-3-small'),
  RUNTIME_DRIVER: z.enum(['process', 'docker']).default('process'),
  SHARED_COMPUTER_ROOT: z.string().min(1).default('/var/lib/grove/workspaces'),
});

export type ApiEnv = z.infer<typeof envSchema>;

export function parseEnv(raw: Record<string, string | undefined>): ApiEnv {
  return envSchema.parse(raw);
}
