-- =====================================================================
-- Shino IELTS: explicit privileges for the Data API roles.
--
-- Newer Supabase projects no longer grant SELECT/INSERT/UPDATE/DELETE on
-- new tables, or EXECUTE on new functions, to anon/authenticated/service_role
-- by default. Earlier migrations relied on those defaults for a few objects,
-- so this migration grants exactly what the app needs. Row Level Security
-- still decides which rows each user sees; nothing here bypasses it.
-- Safe to run on projects that still have the old defaults (grants are
-- idempotent).
-- =====================================================================

-- Helpers called inside RLS policies and CHECK constraints run with the
-- caller's privileges, so signed-in users must be able to execute them.
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.has_role(public.app_role) to authenticated;
grant execute on function public.is_ielts_band(numeric) to authenticated;

-- Admin tables: readable only through their admin/staff RLS policies.
grant select on public.admin_audit_log, public.invite_codes, public.invite_redemptions,
  public.staff_qualifications, public.content_entity_types to authenticated;
