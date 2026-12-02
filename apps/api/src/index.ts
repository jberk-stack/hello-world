import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { parseEnv } from './env.js';

const env = parseEnv(process.env);

export const app = new Hono();

app.use('*', secureHeaders());
app.use(
  '/api/*',
  cors({
    origin: env.WEB_ORIGIN,
    credentials: true,
  })
);

app.get('/health', (c) =>
  c.json({
    service: 'grove-api',
    status: 'ok',
    runtimeDriver: env.RUNTIME_DRIVER,
    databaseDriver: env.DATABASE_DRIVER,
    timestamp: new Date().toISOString(),
  })
);

export type GroveApiApp = typeof app;

if (import.meta.main) {
  Bun.serve({
    hostname: env.API_HOST,
    port: env.API_PORT,
    fetch: app.fetch,
  });
}
