-- =====================================================================
-- Shino IELTS: tighten function access (Supabase security advisor).
--
-- PostgreSQL lets everyone (PUBLIC) execute a new function. Helpers that
-- only triggers or RLS policies need are taken back from PUBLIC/anon, and
-- every function gets a fixed search_path so a caller cannot redirect the
-- names it uses.
--
-- Left callable on purpose:
--   * invite_code_is_valid: the sign-up form checks a code before sign-in.
--   * admin RPCs (set_user_role, create_invite, ...): signed-in users may
--     call them, and each one checks require_admin() inside.
-- =====================================================================

-- Trigger functions: fired by the database, never called through the API.
revoke execute on function public.guard_profile_role(), public.handle_new_user()
  from public, anon, authenticated;

-- Not used by the app; server code works out local dates itself.
revoke execute on function public.user_local_date(uuid, timestamptz)
  from public, anon, authenticated;

-- Used inside RLS policies and CHECK constraints for signed-in users only.
revoke execute on function public.is_admin(), public.is_staff(),
  public.has_role(public.app_role), public.is_ielts_band(numeric)
  from public, anon;
grant execute on function public.is_admin(), public.is_staff(),
  public.has_role(public.app_role), public.is_ielts_band(numeric)
  to authenticated;

-- Fixed search_path for every function that did not set one.
alter function progress_private.forbid_update() set search_path = '';
alter function progress_private.touch_updated_at() set search_path = '';
alter function public.forbid_update_delete() set search_path = '';
alter function public.set_updated_at() set search_path = '';
alter function public.bump_content_version() set search_path = '';
alter function public.is_ielts_band(numeric) set search_path = '';
alter function public.admin_error(text, text) set search_path = '';
alter function public.admin_begin_write(text) set search_path = '';
alter function public.admin_end_write() set search_path = '';
alter function public.admin_write_allowed() set search_path = public;
alter function public.guard_content_write() set search_path = public;
alter function public.normalize_invite_code(text) set search_path = '';
alter function public.hash_invite_code(text) set search_path = public;
alter function public.new_invite_code() set search_path = '';
alter function public.format_invite_code(text) set search_path = '';
alter function public.enforce_invite_on_signup() set search_path = public;
