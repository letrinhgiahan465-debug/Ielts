-- =====================================================================
-- Row Level Security for profiles.
-- IELTS content and attempt tables get their own policies in the
-- content migration that creates them.
-- =====================================================================

alter table public.profiles enable row level security;
create policy profiles_select_own on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
-- role is changeable only by admins (also guarded by a trigger)
grant update (display_name, timezone, daily_goal_minutes, exam_type, target_band,
  current_band, exam_date, onboarding_completed_at) on public.profiles to authenticated;
