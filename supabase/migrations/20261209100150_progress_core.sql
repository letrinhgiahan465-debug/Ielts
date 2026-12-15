-- =============================================================================
-- Shino IELTS: gamification + learning analytics core
--
-- Copied from Shino Chinese Academy; HSK lesson/level events replaced with
-- IELTS practice events (sections, writing tasks, speaking, mock tests).
--
-- Principles
--   * learning_events is the single source of truth for activity. It is
--     append-only and written only by trusted server code (service_role or
--     SECURITY DEFINER functions owned by the migration role). Learners can
--     read their own rows; they can never insert, update or delete them.
--   * xp_ledger is append-only. unique(user_id, source_key) makes every reward
--     idempotent, so retries and double-submits never pay twice.
--   * XP rules live here, in progress_private.award_event_xp, so XP is decided
--     in the same transaction that records the event.
--   * Each event stores the local calendar date in the learner's timezone at the
--     moment it happened; streaks and daily charts are computed from it.
--
-- Leaderboard: intentionally not in the MVP (Enya, 2026-12-09). It would be an
-- opt-in, weekly-XP-only SECURITY DEFINER function in a later migration.
--
-- Depends on: public.profiles(id, timezone) from 20261209100000_core.sql (read
-- dynamically, so this migration also applies when profiles does not exist).
-- =============================================================================

create extension if not exists pgcrypto;

create schema if not exists progress_private;
revoke all on schema progress_private from public;

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------

create table public.learning_events (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  event_type       text not null check (event_type in (
                     'exercise_answered', 'vocab_reviewed',
                     'listening_completed', 'reading_completed', 'writing_submitted',
                     'speaking_attempt', 'exam_completed')),
  skill            text check (skill in (
                     'listening', 'speaking', 'reading', 'writing',
                     'vocabulary', 'grammar', 'pronunciation')),
  source_type      text check (char_length(source_type) <= 64),
  source_id        text check (char_length(source_id) <= 128),
  is_correct       boolean,
  score            numeric(5, 4) check (score >= 0 and score <= 1),
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  tags             text[] not null default '{}' check (cardinality(tags) <= 20),
  metadata         jsonb not null default '{}'::jsonb
                     check (jsonb_typeof(metadata) = 'object' and pg_column_size(metadata) <= 4096),
  idempotency_key  text not null check (char_length(idempotency_key) between 1 and 200),
  occurred_at      timestamptz not null,
  recorded_at      timestamptz not null default now(),
  local_date       date not null,
  time_zone        text not null,
  constraint learning_events_idempotency unique (user_id, idempotency_key),
  -- Speaking and writing bands are AI estimates, never progress scores: these
  -- events are activity only. Azure pronunciation drills are recorded as
  -- exercise_answered with skill = 'pronunciation'.
  constraint learning_events_speaking_ungraded
    check (skill is distinct from 'speaking' or (is_correct is null and score is null)),
  constraint learning_events_writing_ungraded
    check (event_type <> 'writing_submitted' or (is_correct is null and score is null))
);

comment on table public.learning_events is
  'Append-only, server-recorded learning activity. Source of truth for XP, streaks and analytics.';

create index learning_events_user_date_idx  on public.learning_events (user_id, local_date);
create index learning_events_user_type_idx  on public.learning_events (user_id, event_type, local_date);
create index learning_events_user_skill_idx on public.learning_events (user_id, skill, local_date)
  where skill is not null;
create index learning_events_user_source_idx on public.learning_events (user_id, event_type, source_id, occurred_at desc);

create table public.xp_ledger (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  amount      integer not null check (amount > 0 and amount <= 1000),
  reason      text not null check (reason in (
                'exercise', 'vocab_review', 'skill_practice', 'writing',
                'speaking', 'exam', 'quest', 'achievement')),
  source_key  text not null check (char_length(source_key) between 1 and 200),
  event_id    uuid references public.learning_events (id) on delete cascade,
  local_date  date not null,
  created_at  timestamptz not null default now(),
  constraint xp_ledger_once_per_source unique (user_id, source_key)
);

create index xp_ledger_user_date_idx on public.xp_ledger (user_id, local_date);
create index xp_ledger_created_idx   on public.xp_ledger (created_at);

create table public.progress_settings (
  user_id            uuid primary key references auth.users (id) on delete cascade,
  daily_goal_xp      integer not null default 30 check (daily_goal_xp between 10 and 500),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table public.achievements (
  code            text primary key check (code ~ '^[a-z0-9_]{3,64}$'),
  category        text not null check (category in ('streak', 'practice', 'vocabulary', 'skills', 'xp', 'milestone', 'habit')),
  tier            text not null default 'bronze' check (tier in ('bronze', 'silver', 'gold')),
  title_vi        text not null,
  title_en        text not null,
  description_vi  text not null,
  description_en  text not null,
  icon            text not null,
  -- Explicit, machine-checkable condition. Validated by the TypeScript domain
  -- (src/domain/progress/achievements.ts) before evaluation.
  condition       jsonb not null check (jsonb_typeof(condition) = 'object' and condition ? 'kind'),
  xp_reward       integer not null default 0 check (xp_reward between 0 and 500),
  sort_order      integer not null default 0,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.user_achievements (
  user_id          uuid not null references auth.users (id) on delete cascade,
  achievement_code text not null references public.achievements (code) on update cascade,
  unlocked_at      timestamptz not null default now(),
  primary key (user_id, achievement_code)
);

create table public.daily_quest_assignments (
  user_id      uuid not null references auth.users (id) on delete cascade,
  local_date   date not null,
  slot         smallint not null check (slot between 0 and 4),
  quest_code   text not null check (char_length(quest_code) between 1 and 64),
  params       jsonb not null check (jsonb_typeof(params) = 'object'),
  xp_reward    integer not null check (xp_reward between 0 and 100),
  assigned_at  timestamptz not null default now(),
  completed_at timestamptz,
  primary key (user_id, local_date, quest_code),
  unique (user_id, local_date, slot)
);

-- -----------------------------------------------------------------------------
-- Append-only guards (apply to every role, including service_role)
-- -----------------------------------------------------------------------------

create function progress_private.forbid_update() returns trigger
language plpgsql as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = '42501';
end $$;

create trigger learning_events_append_only before update on public.learning_events
  for each row execute function progress_private.forbid_update();
create trigger xp_ledger_append_only before update on public.xp_ledger
  for each row execute function progress_private.forbid_update();

create function progress_private.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger progress_settings_touch before update on public.progress_settings
  for each row execute function progress_private.touch_updated_at();
create trigger achievements_touch before update on public.achievements
  for each row execute function progress_private.touch_updated_at();

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------

-- Mirror of MAX_EVENT_SECONDS in src/domain/progress/events.ts.
create function progress_private.max_event_seconds(p_event_type text) returns integer
language sql immutable set search_path = '' as $$
  select case p_event_type
    when 'exercise_answered'   then 300
    when 'vocab_reviewed'      then 120
    when 'listening_completed' then 2400
    when 'reading_completed'   then 4200
    when 'writing_submitted'   then 4200
    when 'speaking_attempt'    then 1200
    when 'exam_completed'      then 14400
    else 0
  end
$$;

-- Learner's IANA timezone from profiles; falls back to Asia/Ho_Chi_Minh when
-- missing or invalid.
create function progress_private.user_time_zone(p_user_id uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  v_tz text;
begin
  if to_regclass('public.profiles') is not null then
    execute 'select timezone from public.profiles where id = $1' into v_tz using p_user_id;
  end if;
  if v_tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = v_tz) then
    v_tz := 'Asia/Ho_Chi_Minh';
  end if;
  return v_tz;
end $$;

-- The caller's own timezone. Learners get this, not user_time_zone(any id).
create function progress_private.my_time_zone() returns text
language sql stable security definer set search_path = '' as $$
  select progress_private.user_time_zone(auth.uid())
$$;

create function progress_private.lock_user(p_user_id uuid) returns void
language sql set search_path = '' as $$
  select pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('progress:' || p_user_id::text, 0));
$$;

-- Daily XP caps per reason (anti-farming). null = uncapped.
create function progress_private.daily_xp_cap(p_reason text) returns integer
language sql immutable set search_path = '' as $$
  select case p_reason
    when 'vocab_review'   then 150
    when 'skill_practice' then 150
    when 'writing'        then 60
    when 'speaking'       then 40
    when 'exercise'       then 100
    when 'exam'           then 150
    else null
  end
$$;

-- Inserts one ledger row, respecting the daily cap and idempotency.
-- Caller must hold progress_private.lock_user for p_user_id.
create function progress_private.insert_xp(
  p_user_id uuid, p_amount integer, p_reason text, p_source_key text,
  p_event_id uuid, p_local_date date
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_cap    integer := progress_private.daily_xp_cap(p_reason);
  v_used   integer;
  v_amount integer := p_amount;
  v_rows   integer;
begin
  if v_amount is null or v_amount <= 0 then
    return 0;
  end if;
  if v_cap is not null then
    select coalesce(sum(amount), 0) into v_used
      from public.xp_ledger
     where user_id = p_user_id and local_date = p_local_date and reason = p_reason;
    v_amount := least(v_amount, v_cap - v_used);
    if v_amount <= 0 then
      return 0;
    end if;
  end if;

  insert into public.xp_ledger (user_id, amount, reason, source_key, event_id, local_date)
  values (p_user_id, v_amount, p_reason, p_source_key, p_event_id, p_local_date)
  on conflict (user_id, source_key) do nothing;
  get diagnostics v_rows = row_count;
  return case when v_rows = 1 then v_amount else 0 end;
end $$;

-- XP rules. One reward per distinct source_key; see docs/XP_RULES.md.
create function progress_private.award_event_xp(p_event public.learning_events, p_xp_hint integer)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  e        public.learning_events := p_event;
  v_amount integer := 0;
  v_reason text;
  v_key    text;
  v_day    text := e.local_date::text;
begin
  case e.event_type
    when 'exercise_answered' then
      -- Answers inside a timed section are paid through the section reward.
      if e.is_correct is true and not (e.metadata ? 'attempt_id') then
        v_amount := 2; v_reason := 'exercise'; v_key := 'exercise:' || e.source_id;
      end if;
    when 'vocab_reviewed' then
      if e.is_correct is not null then
        v_amount := case when e.is_correct then 2 else 1 end;
        v_reason := 'vocab_review';
        v_key    := 'vocab:' || e.source_id || ':' || v_day;
      end if;
    when 'listening_completed', 'reading_completed' then
      v_amount := 5 + round(5 * coalesce(e.score, 0))::integer;
      v_reason := 'skill_practice';
      v_key    := e.event_type || ':' || e.source_id || ':' || v_day;
    when 'writing_submitted' then
      -- Paid for finishing a task at the minimum length (checked by the server
      -- before recording), never for the AI's band estimate.
      v_amount := 15; v_reason := 'writing'; v_key := 'writing:' || e.source_id || ':' || v_day;
    when 'speaking_attempt' then
      -- Rewards practice effort only (at least 2 seconds recorded).
      if e.duration_seconds >= 10 then
        v_amount := 5; v_reason := 'speaking'; v_key := 'speaking:' || e.source_id || ':' || v_day;
      end if;
    when 'exam_completed' then
      v_amount := 20 + round(30 * coalesce(e.score, 0))::integer;
      v_reason := 'exam';
      v_key    := 'exam:' || e.source_id || ':' || v_day;
    else
      v_amount := 0;
  end case;

  if v_amount <= 0 or v_key is null or e.source_id is null then
    return 0;
  end if;
  return progress_private.insert_xp(e.user_id, v_amount, v_reason, v_key, e.id, e.local_date);
end $$;

-- -----------------------------------------------------------------------------
-- Write API (service_role only; never callable by learners)
-- -----------------------------------------------------------------------------

create function public.record_learning_event(
  p_user_id          uuid,
  p_event_type       text,
  p_idempotency_key  text,
  p_skill            text        default null,
  p_source_type      text        default null,
  p_source_id        text        default null,
  p_is_correct       boolean     default null,
  p_score            numeric     default null,
  p_duration_seconds integer     default 0,
  p_tags             text[]      default '{}',
  p_metadata         jsonb       default '{}'::jsonb,
  p_xp_hint          integer     default null,
  p_occurred_at      timestamptz default now()
) returns table (event_id uuid, inserted boolean, xp_awarded integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_occurred timestamptz;
  v_tz       text;
  v_event    public.learning_events;
  v_xp       integer;
begin
  if p_user_id is null then
    raise exception 'p_user_id is required' using errcode = '22004';
  end if;

  -- Never in the future; at most 7 days old (offline sync window).
  v_occurred := least(coalesce(p_occurred_at, now()), now());
  if v_occurred < now() - interval '7 days' then
    raise exception 'occurred_at is older than 7 days' using errcode = '22007';
  end if;

  perform progress_private.lock_user(p_user_id);
  v_tz := progress_private.user_time_zone(p_user_id);

  insert into public.learning_events (
    user_id, event_type, skill, source_type, source_id, is_correct, score,
    duration_seconds, tags, metadata, idempotency_key, occurred_at, local_date, time_zone
  ) values (
    p_user_id, p_event_type, p_skill, p_source_type, p_source_id, p_is_correct, p_score,
    least(greatest(coalesce(p_duration_seconds, 0), 0), progress_private.max_event_seconds(p_event_type)),
    coalesce(p_tags, '{}'), coalesce(p_metadata, '{}'::jsonb), p_idempotency_key, v_occurred,
    (v_occurred at time zone v_tz)::date, v_tz
  )
  on conflict on constraint learning_events_idempotency do nothing
  returning * into v_event;

  if v_event.id is null then
    return query
      select le.id, false, 0
        from public.learning_events le
       where le.user_id = p_user_id and le.idempotency_key = p_idempotency_key;
    return;
  end if;

  v_xp := progress_private.award_event_xp(v_event, p_xp_hint);
  return query select v_event.id, true, v_xp;
end $$;

-- Unlocks an achievement once and pays its xp_reward once.
create function public.unlock_achievement(p_user_id uuid, p_code text)
returns table (unlocked boolean, xp_awarded integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_reward integer;
  v_rows   integer;
  v_xp     integer := 0;
  v_date   date;
begin
  select a.xp_reward into v_reward from public.achievements a where a.code = p_code and a.is_active;
  if not found then
    raise exception 'unknown or inactive achievement %', p_code using errcode = '22023';
  end if;

  perform progress_private.lock_user(p_user_id);
  insert into public.user_achievements (user_id, achievement_code)
  values (p_user_id, p_code) on conflict do nothing;
  get diagnostics v_rows = row_count;

  if v_rows = 1 and v_reward > 0 then
    v_date := (now() at time zone progress_private.user_time_zone(p_user_id))::date;
    v_xp := progress_private.insert_xp(p_user_id, v_reward, 'achievement', 'achievement:' || p_code, null, v_date);
  end if;
  return query select v_rows = 1, v_xp;
end $$;

-- Assigns today's quests. Existing assignments for that date are kept, so the
-- set is stable for the whole day.
create function public.assign_daily_quests(p_user_id uuid, p_local_date date, p_quests jsonb)
returns setof public.daily_quest_assignments
language plpgsql security definer set search_path = '' as $$
begin
  if jsonb_typeof(p_quests) <> 'array' or jsonb_array_length(p_quests) > 5 then
    raise exception 'p_quests must be an array of at most 5 quests' using errcode = '22023';
  end if;

  perform progress_private.lock_user(p_user_id);
  if not exists (select 1 from public.daily_quest_assignments d
                  where d.user_id = p_user_id and d.local_date = p_local_date) then
    insert into public.daily_quest_assignments (user_id, local_date, slot, quest_code, params, xp_reward)
    select p_user_id, p_local_date, (q.ordinality - 1)::smallint,
           q.value ->> 'code', q.value -> 'params', (q.value ->> 'xp_reward')::integer
      from jsonb_array_elements(p_quests) with ordinality as q(value, ordinality);
  end if;

  return query select * from public.daily_quest_assignments d
                where d.user_id = p_user_id and d.local_date = p_local_date
                order by d.slot;
end $$;

-- Marks a quest complete once and pays its stored reward once. The server
-- verifies completion against learning_events before calling this.
create function public.complete_daily_quest(p_user_id uuid, p_local_date date, p_quest_code text)
returns table (completed boolean, xp_awarded integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_reward integer;
  v_xp     integer := 0;
begin
  perform progress_private.lock_user(p_user_id);
  update public.daily_quest_assignments d
     set completed_at = now()
   where d.user_id = p_user_id and d.local_date = p_local_date
     and d.quest_code = p_quest_code and d.completed_at is null
  returning d.xp_reward into v_reward;

  if not found then
    return query select false, 0;
    return;
  end if;

  v_xp := progress_private.insert_xp(
    p_user_id, v_reward, 'quest', 'quest:' || p_local_date::text || ':' || p_quest_code, null, p_local_date);
  return query select true, v_xp;
end $$;

-- -----------------------------------------------------------------------------
-- Read models (security_invoker: RLS of the caller applies)
-- -----------------------------------------------------------------------------

create view public.daily_activity with (security_invoker = true) as
with ev as (
  select user_id, local_date,
         count(*) as activities,
         sum(duration_seconds)::bigint as study_seconds,
         count(*) filter (where event_type in ('listening_completed', 'reading_completed', 'writing_submitted'))
           as sections_completed,
         count(*) filter (where event_type = 'exercise_answered') as exercises_answered,
         count(*) filter (where event_type = 'vocab_reviewed')    as vocab_reviews
    from public.learning_events
   group by user_id, local_date
), xp as (
  select user_id, local_date, sum(amount)::bigint as xp,
         -- XP from learning itself; excludes quest and achievement rewards so
         -- the daily goal and the "earn XP" quest cannot be met by rewards.
         (sum(amount) filter (where reason not in ('quest', 'achievement')))::bigint as learning_xp
    from public.xp_ledger
   group by user_id, local_date
)
select user_id, local_date,
       coalesce(xp.xp, 0)                 as xp,
       coalesce(xp.learning_xp, 0)        as learning_xp,
       coalesce(ev.activities, 0)         as activities,
       coalesce(ev.study_seconds, 0)      as study_seconds,
       coalesce(ev.sections_completed, 0) as sections_completed,
       coalesce(ev.exercises_answered, 0) as exercises_answered,
       coalesce(ev.vocab_reviews, 0)      as vocab_reviews
  from ev full join xp using (user_id, local_date);

create view public.skill_daily_stats with (security_invoker = true) as
select user_id, local_date, skill,
       count(*)                                           as activities,
       count(*) filter (where is_correct is not null)     as graded_attempts,
       count(*) filter (where is_correct)                 as correct,
       count(score)                                       as scored,
       coalesce(sum(score), 0)::numeric                   as score_sum,
       sum(duration_seconds)::bigint                      as study_seconds
  from public.learning_events
 where skill is not null
 group by user_id, local_date, skill;

-- Everything the progress dashboard needs, for the calling learner only.
create function public.progress_snapshot(p_days integer default 400)
returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_uid   uuid := auth.uid();
  v_since date;
  v_tz    text;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  v_tz := progress_private.my_time_zone();
  v_since := (now() at time zone v_tz)::date - least(greatest(p_days, 1), 800);

  return jsonb_build_object(
    'time_zone', v_tz,
    'generated_at', now(),
    'settings', (select to_jsonb(s) - 'user_id' from public.progress_settings s where s.user_id = v_uid),
    'total_xp', (select coalesce(sum(amount), 0) from public.xp_ledger where user_id = v_uid),
    'active_dates', (select coalesce(jsonb_agg(d.local_date order by d.local_date), '[]')
                       from public.daily_activity d where d.user_id = v_uid and d.activities > 0),
    'daily', (select coalesce(jsonb_agg(to_jsonb(d) - 'user_id' order by d.local_date), '[]')
                from public.daily_activity d where d.user_id = v_uid and d.local_date >= v_since),
    'skills_daily', (select coalesce(jsonb_agg(to_jsonb(s) - 'user_id' order by s.local_date), '[]')
                       from public.skill_daily_stats s where s.user_id = v_uid and s.local_date >= v_since),
    'skills_total', (select coalesce(jsonb_agg(t), '[]') from (
                       select skill, sum(activities) as activities, sum(graded_attempts) as graded_attempts,
                              sum(correct) as correct, sum(study_seconds) as study_seconds
                         from public.skill_daily_stats where user_id = v_uid group by skill) t),
    'totals', (select jsonb_build_object(
                 'study_seconds', coalesce(sum(duration_seconds), 0),
                 'listening_sections', count(*) filter (where event_type = 'listening_completed'),
                 'reading_sections', count(*) filter (where event_type = 'reading_completed'),
                 'writing_tasks', count(*) filter (where event_type = 'writing_submitted'),
                 'vocab_reviews', count(*) filter (where event_type = 'vocab_reviewed'),
                 'speaking_attempts', count(*) filter (where event_type = 'speaking_attempt'),
                 'exams_completed', count(*) filter (where event_type = 'exam_completed'),
                 'first_activity_date', min(local_date))
                 from public.learning_events where user_id = v_uid),
    'vocab', (select jsonb_build_object(
                 'tracked', count(*),
                 'mastered', count(*) filter (where mastery = 'mastered'),
                 'known', count(*) filter (where mastery = 'known'),
                 'familiar', count(*) filter (where mastery = 'familiar'),
                 'learning', count(*) filter (where mastery not in ('familiar', 'known', 'mastered') or mastery is null),
                 'difficult', count(*) filter (where is_difficult),
                 'due_now', count(*) filter (where due_at <= now()))
                from (select distinct on (source_id)
                             -- Vocabulary/SRS thread decides mastery; FSRS card state is metadata.state.
                             metadata ->> 'mastery' as mastery,
                             coalesce((metadata ->> 'is_difficult')::boolean, false) as is_difficult,
                             case when metadata ->> 'due_at' ~ '^\d{4}-\d{2}-\d{2}'
                                  then (metadata ->> 'due_at')::timestamptz end as due_at
                        from public.learning_events
                       where user_id = v_uid and event_type = 'vocab_reviewed' and source_id is not null
                       order by source_id, occurred_at desc, recorded_at desc) latest),
    'vocab_recent', (select jsonb_build_object(
                 'reviews', count(*), 'correct', count(*) filter (where is_correct))
                from public.learning_events
               where user_id = v_uid and event_type = 'vocab_reviewed' and is_correct is not null
                 and local_date >= (now() at time zone v_tz)::date - 30),
    'tags_recent', (select coalesce(jsonb_agg(t), '[]') from (
                       select tag, skill, count(*) as graded_attempts, count(*) filter (where is_correct) as correct,
                              max(local_date) as last_seen
                         from public.learning_events, unnest(tags) as tag
                        where user_id = v_uid and is_correct is not null
                          and local_date >= (now() at time zone v_tz)::date - 60
                        group by tag, skill) t),
    'achievements', (select coalesce(jsonb_agg(jsonb_build_object('code', achievement_code, 'unlocked_at', unlocked_at)), '[]')
                       from public.user_achievements where user_id = v_uid),
    'quests_completed', (select count(*) from public.daily_quest_assignments
                          where user_id = v_uid and completed_at is not null),
    'quests_today', (select coalesce(jsonb_agg(to_jsonb(q) - 'user_id' order by q.slot), '[]')
                       from public.daily_quest_assignments q
                      where q.user_id = v_uid and q.local_date = (now() at time zone v_tz)::date)
  );
end $$;

-- -----------------------------------------------------------------------------
-- Row Level Security and privileges
-- -----------------------------------------------------------------------------

alter table public.learning_events         enable row level security;
alter table public.xp_ledger               enable row level security;
alter table public.progress_settings       enable row level security;
alter table public.achievements            enable row level security;
alter table public.user_achievements       enable row level security;
alter table public.daily_quest_assignments enable row level security;

create policy "own events are readable" on public.learning_events
  for select to authenticated using (user_id = (select auth.uid()));
create policy "own xp is readable" on public.xp_ledger
  for select to authenticated using (user_id = (select auth.uid()));
create policy "own achievements are readable" on public.user_achievements
  for select to authenticated using (user_id = (select auth.uid()));
create policy "own quests are readable" on public.daily_quest_assignments
  for select to authenticated using (user_id = (select auth.uid()));
create policy "active achievements are public" on public.achievements
  for select to anon, authenticated using (is_active);

create policy "own settings are readable" on public.progress_settings
  for select to authenticated using (user_id = (select auth.uid()));
create policy "own settings are insertable" on public.progress_settings
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own settings are updatable" on public.progress_settings
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Defense in depth: learners get read-only table privileges on activity data,
-- whatever the default grants of the platform are.
revoke all on public.learning_events, public.xp_ledger, public.user_achievements,
              public.daily_quest_assignments, public.achievements
  from anon, authenticated;
grant select on public.learning_events, public.xp_ledger, public.user_achievements,
                public.daily_quest_assignments to authenticated;
grant select on public.achievements to anon, authenticated;
revoke all on public.progress_settings from anon, authenticated;
grant select, insert on public.progress_settings to authenticated;
grant update (daily_goal_xp) on public.progress_settings to authenticated;
revoke all on public.daily_activity, public.skill_daily_stats from anon, authenticated;
grant select on public.daily_activity, public.skill_daily_stats to authenticated;

-- Functions: PostgreSQL grants EXECUTE to PUBLIC by default; take it back.
revoke all on all functions in schema progress_private from public, anon, authenticated;
revoke all on function public.record_learning_event(uuid, text, text, text, text, text, boolean, numeric, integer, text[], jsonb, integer, timestamptz) from public, anon, authenticated;
revoke all on function public.unlock_achievement(uuid, text) from public, anon, authenticated;
revoke all on function public.assign_daily_quests(uuid, date, jsonb) from public, anon, authenticated;
revoke all on function public.complete_daily_quest(uuid, date, text) from public, anon, authenticated;
revoke all on function public.progress_snapshot(integer) from public, anon;

grant usage on schema progress_private to authenticated;
grant execute on function progress_private.my_time_zone() to authenticated;
grant execute on function public.record_learning_event(uuid, text, text, text, text, text, boolean, numeric, integer, text[], jsonb, integer, timestamptz) to service_role;
grant execute on function public.unlock_achievement(uuid, text) to service_role;
grant execute on function public.assign_daily_quests(uuid, date, jsonb) to service_role;
grant execute on function public.complete_daily_quest(uuid, date, text) to service_role;
grant execute on function public.progress_snapshot(integer) to authenticated;
