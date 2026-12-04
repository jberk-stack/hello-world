-- Executed automatically on first initialization of a local PostgreSQL container.
-- Enables pgvector for hybrid memory embeddings and pgcrypto for UUID/token helpers.
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
