-- Supabase Storage & RLS reference migration for SMK Tiara Nusa One
-- Apply in Supabase SQL Editor or Supabase CLI migrations when provisioning a hosted Supabase dev project.
-- Private buckets only: downloads must go through server-authorized short-lived signed URLs.

-- 1. Storage buckets (Supabase storage.buckets table exists on hosted/CLI Supabase)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'storage' AND table_name = 'buckets') THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES
      ('humanis-evidence', 'humanis-evidence', false, 10485760, ARRAY['application/pdf', 'image/png', 'image/jpeg']),
      ('sentra-receipts', 'sentra-receipts', false, 5242880, ARRAY['application/pdf', 'image/png', 'image/jpeg']),
      ('spmb-documents', 'spmb-documents', false, 5242880, ARRAY['application/pdf', 'image/png', 'image/jpeg']),
      ('eraport-signatures', 'eraport-signatures', false, 2097152, ARRAY['image/png', 'image/jpeg'])
    ON CONFLICT (id) DO UPDATE SET public = false;
  END IF;
END
$$;

-- 2. Enforce RLS across all application schemas exposed or potentially exposed via Supabase PostgREST.
-- Default posture: deny all direct anon/authenticated Data API access; server backends connect via
-- dedicated least-privilege PostgreSQL roles (humanis_app, sentra_app, tracer_app, domain_app)
-- and enforce application-level RBAC + record ownership checks on every request.
CREATE OR REPLACE FUNCTION public.enable_strict_rls_for_schema(target_schema text)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  tbl record;
BEGIN
  FOR tbl IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = target_schema
      AND tablename NOT LIKE '_prisma_%'
  LOOP
    EXECUTE format('ALTER TABLE %I.%I ENABLE ROW LEVEL SECURITY;', target_schema, tbl.tablename);
    EXECUTE format('ALTER TABLE %I.%I FORCE ROW LEVEL SECURITY;', target_schema, tbl.tablename);
    -- Allow owning schema role (application backend) full access, deny anon/authenticated Data API by default
    EXECUTE format('DROP POLICY IF EXISTS backend_owner_all ON %I.%I;', target_schema, tbl.tablename);
    EXECUTE format(
      'CREATE POLICY backend_owner_all ON %I.%I FOR ALL TO %I USING (true) WITH CHECK (true);',
      target_schema,
      tbl.tablename,
      CASE
        WHEN target_schema = 'humanis' THEN 'humanis_app'
        WHEN target_schema = 'sentra' THEN 'sentra_app'
        WHEN target_schema = 'tracer' THEN 'tracer_app'
        ELSE 'domain_app'
      END
    );
    EXECUTE format('REVOKE ALL ON TABLE %I.%I FROM anon, authenticated;', target_schema, tbl.tablename);
  END LOOP;
END;
$$;
