-- Local Supabase-compatible PostgreSQL 17 bootstrap for SMK Tiara Nusa One
-- Establishes explicit schema ownership, Supabase Data API roles (anon, authenticated, service_role),
-- and least-privilege per-application backend roles.
-- Never run with production credentials; dev/local use only.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN NOINHERIT BYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'humanis_app') THEN
    CREATE ROLE humanis_app LOGIN PASSWORD 'humanis_dev_password' NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sentra_app') THEN
    CREATE ROLE sentra_app LOGIN PASSWORD 'sentra_dev_password' NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'tracer_app') THEN
    CREATE ROLE tracer_app LOGIN PASSWORD 'tracer_dev_password' NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'domain_app') THEN
    CREATE ROLE domain_app LOGIN PASSWORD 'domain_dev_password' NOINHERIT;
  END IF;
END
$$;

-- Explicit schema ownership (one authoritative migration history per app)
CREATE SCHEMA IF NOT EXISTS humanis AUTHORIZATION humanis_app;
CREATE SCHEMA IF NOT EXISTS sentra AUTHORIZATION sentra_app;
CREATE SCHEMA IF NOT EXISTS tracer AUTHORIZATION tracer_app;
CREATE SCHEMA IF NOT EXISTS epoint AUTHORIZATION domain_app;
CREATE SCHEMA IF NOT EXISTS presta AUTHORIZATION domain_app;
CREATE SCHEMA IF NOT EXISTS riasec AUTHORIZATION domain_app;
CREATE SCHEMA IF NOT EXISTS eraport AUTHORIZATION domain_app;
CREATE SCHEMA IF NOT EXISTS spmb AUTHORIZATION domain_app;

-- Revoke default public creation to enforce least privilege
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA humanis TO humanis_app, service_role;
GRANT USAGE ON SCHEMA sentra TO sentra_app, service_role;
GRANT USAGE ON SCHEMA tracer TO tracer_app, service_role;
GRANT USAGE ON SCHEMA epoint, presta, riasec, eraport, spmb TO domain_app, service_role;

-- Default privileges so owner-executed migrations (DIRECT_URL) grant DML strictly to each schema's app role
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA humanis GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO humanis_app;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA humanis GRANT USAGE, SELECT ON SEQUENCES TO humanis_app;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA sentra GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO sentra_app;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA sentra GRANT USAGE, SELECT ON SEQUENCES TO sentra_app;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA tracer GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO tracer_app;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA tracer GRANT USAGE, SELECT ON SEQUENCES TO tracer_app;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA epoint GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO domain_app;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA presta GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO domain_app;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA riasec GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO domain_app;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA eraport GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO domain_app;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA spmb GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO domain_app;

-- Supabase Data API roles receive zero default table privileges until explicit RLS policies grant them
REVOKE ALL ON SCHEMA humanis, sentra, tracer, epoint, presta, riasec, eraport, spmb FROM anon, authenticated;
