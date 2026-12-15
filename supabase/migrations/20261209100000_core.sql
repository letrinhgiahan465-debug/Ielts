-- =====================================================================
-- Shino IELTS: core types, profiles and role helpers
-- Copied from Shino Chinese Academy; HSK curriculum fields replaced
-- with IELTS goal fields.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Shared enums ----------
create type public.app_role as enum ('learner', 'content_editor', 'reviewer', 'admin');
create type public.content_status as enum ('draft', 'in_review', 'published', 'archived');
-- Where a piece of content comes from. Shown to learners as a label.
create type public.source_type as enum (
  'original',            -- written for Shino IELTS ("Shino original practice")
  'simulated_exam',      -- platform-written questions in IELTS format (never official)
  'dev_seed'             -- development/test fixtures only; must never exist in production
);

-- ---------- append-only helper ----------
create or replace function public.forbid_update_delete()
returns trigger language plpgsql as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = '42501';
end $$;

-- ---------- updated_at helper ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Bumps the optimistic-locking version on every content update.
create or replace function public.bump_content_version()
returns trigger language plpgsql as $$
begin
  new.version := old.version + 1;
  new.updated_at := now();
  if new.status = 'published' and old.status is distinct from 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  if new.status = 'archived' and old.status is distinct from 'archived' then
    new.archived_at := now();
  end if;
  return new;
end $$;

-- ---------- IELTS goal types ----------
create type public.ielts_exam_type as enum ('academic', 'general_training');

-- IELTS bands run 0-9 in half steps.
create or replace function public.is_ielts_band(p numeric)
returns boolean language sql immutable as $$
  select p between 0 and 9 and p * 2 = trunc(p * 2);
$$;

-- ---------- Profiles ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  role public.app_role not null default 'learner',
  timezone text not null default 'Asia/Ho_Chi_Minh',
  daily_goal_minutes int not null default 30 check (daily_goal_minutes between 5 and 240),
  exam_type public.ielts_exam_type not null default 'academic',
  target_band numeric(2,1) not null default 8.0 check (public.is_ielts_band(target_band) and target_band >= 4),
  -- The learner's own estimate; null until they give one or finish a placement test.
  current_band numeric(2,1) check (current_band is null or public.is_ielts_band(current_band)),
  exam_date date,
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------- Role helpers (security definer so policies stay short) ----------
create or replace function public.has_role(p_role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = p_role);
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('content_editor', 'reviewer', 'admin')
  );
$$;

-- Only admins (or the database owner / service role, where auth.uid() is null) may change a role.
create or replace function public.guard_profile_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null and not public.is_admin() then
    raise exception 'only admins can change roles' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger profiles_guard_role before update on public.profiles
  for each row execute function public.guard_profile_role();

-- Create a profile row for every new auth user.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', null))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Learner-local "today" (used for daily activity and streaks).
create or replace function public.user_local_date(p_user uuid, p_at timestamptz default now())
returns date language sql stable security definer set search_path = public as $$
  select (p_at at time zone coalesce(
    (select timezone from public.profiles where id = p_user), 'Asia/Ho_Chi_Minh'))::date;
$$;
