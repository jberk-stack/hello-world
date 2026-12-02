import { neon } from '@neondatabase/serverless';
import { drizzle as drizzleNeon, type NeonHttpDatabase } from 'drizzle-orm/neon-http';
import { drizzle as drizzlePostgres, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres, { type Sql } from 'postgres';
import * as schema from './schema/index.js';

export type DatabaseDriver = 'postgres' | 'neon';

export type GroveDatabase = PostgresJsDatabase<typeof schema> | NeonHttpDatabase<typeof schema>;

export interface DatabaseConnection {
  readonly db: GroveDatabase;
  readonly driver: DatabaseDriver;
  close(): Promise<void>;
}

export interface CreateDatabaseOptions {
  readonly connectionString: string;
  readonly driver?: DatabaseDriver;
  readonly maxConnections?: number;
}

/**
 * Tradeoff: Supporting both `postgres.js` (long-lived TCP pool for local/Docker/Fly/Railway)
 * and `@neondatabase/serverless` (HTTP fetch for Neon) behind one typed factory lets operators
 * switch PostgreSQL topologies via `DATABASE_DRIVER` without changing any query module.
 */
export function createDatabase(options: CreateDatabaseOptions): DatabaseConnection {
  const driver: DatabaseDriver = options.driver ?? 'postgres';

  if (driver === 'neon') {
    const sqlClient = neon(options.connectionString);
    const db = drizzleNeon(sqlClient, { schema });
    return {
      db,
      driver,
      async close() {
        // Neon HTTP transport is stateless; no persistent socket pool to drain.
      },
    };
  }

  const sqlClient: Sql = postgres(options.connectionString, {
    max: options.maxConnections ?? 10,
    idle_timeout: 20,
    connect_timeout: 10,
  });
  const db = drizzlePostgres(sqlClient, { schema });

  return {
    db,
    driver,
    async close() {
      await sqlClient.end({ timeout: 5 });
    },
  };
}
