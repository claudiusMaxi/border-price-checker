-- Initialize database with required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "btree_gin";

-- Create initial admin user (optional)
-- You can remove this if you don't need a default admin user

-- Note: This will be executed only if the database is empty
-- The migrations and seeds will handle the actual table creation