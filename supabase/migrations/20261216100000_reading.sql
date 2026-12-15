-- =====================================================================
-- Shino IELTS: Reading practice (Academic).
--
-- Security model
--   * Learners never read reading_tests directly: the table holds the answer
--     key. Every learner read goes through the SECURITY DEFINER functions
--     below, which return the public body only. Answers and explanations are
--     shown only for an attempt the learner has already finished.
--   * Learners never send scores. They save a response per question; the
--     score, the band estimate and XP are worked out here.
--   * The timer is enforced here: answers after deadline_at (+30 s for
--     network delay) are refused; finishing late is recorded as time_up.
--   * Progress goes through public.record_learning_event: one
--     reading_completed event per attempt (XP), plus one exercise_answered
--     per question (no XP, metadata.attempt_id) so accuracy by question type
--     shows up in analytics.
-- Content labelling: source_type 'original' (Shino-written practice) or
-- 'simulated_exam' (full tests in the IELTS format). Never official items.
-- Band estimates use the commonly published Academic Reading conversion
-- table; IDP confirms the anchors 15 = 5, 23 = 6, 30 = 7, 35 = 8. Sets with
-- fewer than 40 questions are scaled to 40 and labelled as rough estimates.
-- =====================================================================

create table public.reading_tests (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  exam_type        public.ielts_exam_type not null default 'academic',
  kind             text not null default 'practice' check (kind in ('practice', 'full_test')),
  title            text not null check (char_length(title) between 1 and 200),
  description      text not null default '' check (char_length(description) <= 1000),
  topic            text not null default '' check (char_length(topic) <= 80),
  duration_seconds int not null check (duration_seconds between 300 and 7200),
  -- Public content: passages and question groups (validated by the guard below
  -- and by src/domain/reading/schema.ts).
  body             jsonb not null check (jsonb_typeof(body) = 'object'),
  -- Private: { "<question key>": { "accept": ["..."], "explanation": "..." } }
  answer_key       jsonb not null check (jsonb_typeof(answer_key) = 'object'),
  source_type      public.source_type not null default 'original',
  status           public.content_status not null default 'draft',
  position         int not null default 0,
  version          int not null default 1,
  published_at     timestamptz,
  archived_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index reading_tests_published_idx on public.reading_tests (exam_type, position) where status = 'published';
create trigger reading_tests_version before update on public.reading_tests
  for each row execute function public.bump_content_version();

-- One row per question, in paper order.
create or replace function public.reading_questions(p_body jsonb)
returns table (group_key text, group_type text, word_limit int, question_key text, question_number int,
               option_ids text[], ord bigint)
language sql immutable set search_path = '' as $$
  with g as (
    select g.value as grp, g.ordinality as gi from pg_catalog.jsonb_array_elements(p_body -> 'groups') with ordinality g
  ), q as (
    select g.grp, g.gi, q.value as qu, q.ordinality as qi
      from g, pg_catalog.jsonb_array_elements(g.grp -> 'questions') with ordinality q
  )
  select q.grp ->> 'key', q.grp ->> 'type', (q.grp ->> 'word_limit')::int,
         q.qu ->> 'key', (q.qu ->> 'number')::int,
         array(select o ->> 'id' from pg_catalog.jsonb_array_elements(coalesce(q.qu -> 'options', q.grp -> 'options', '[]'::jsonb)) o),
         row_number() over (order by q.gi, q.qi)
    from q;
$$;

create or replace function public.reading_tests_guard() returns trigger
language plpgsql set search_path = public as $$
declare
  v_bad text;
begin
  if jsonb_typeof(new.body -> 'passages') <> 'array' or jsonb_array_length(new.body -> 'passages') not between 1 and 3
     or jsonb_typeof(new.body -> 'groups') <> 'array' or jsonb_array_length(new.body -> 'groups') = 0 then
    raise exception 'body needs 1-3 passages and at least one question group' using errcode = '23514';
  end if;
  select string_agg(g ->> 'key', ', ') into v_bad from jsonb_array_elements(new.body -> 'groups') g
   where g ->> 'type' not in ('tfng', 'ynng', 'mcq', 'matching', 'completion')
      or not exists (select 1 from jsonb_array_elements(new.body -> 'passages') p where p ->> 'key' = g ->> 'passage')
      or coalesce(g ->> 'instructions', '') = ''
      or (g ->> 'type' = 'completion' and coalesce((g ->> 'word_limit')::int, 0) not between 1 and 5)
      or (g ->> 'type' = 'matching' and jsonb_typeof(g -> 'options') <> 'array');
  if v_bad is not null then
    raise exception 'invalid question groups: %', v_bad using errcode = '23514';
  end if;
  if (select count(*) from public.reading_questions(new.body))
     <> (select count(distinct question_key) from public.reading_questions(new.body) where question_key ~ '^[a-z0-9-]{1,40}$') then
    raise exception 'every question needs a unique key' using errcode = '23514';
  end if;
  if (select count(*) from public.reading_questions(new.body)) not between 1 and 40 then
    raise exception 'a test has 1-40 questions' using errcode = '23514';
  end if;
  select string_agg(q.question_key, ', ') into v_bad
    from public.reading_questions(new.body) q
   where jsonb_typeof(new.answer_key -> q.question_key -> 'accept') is distinct from 'array'
      or jsonb_array_length(new.answer_key -> q.question_key -> 'accept') = 0
      or coalesce(new.answer_key -> q.question_key ->> 'explanation', '') = ''
      or (q.group_type in ('mcq', 'matching') and (cardinality(q.option_ids) < 2 or exists (
            select 1 from jsonb_array_elements_text(new.answer_key -> q.question_key -> 'accept') a where a <> all (q.option_ids))))
      or (q.group_type = 'tfng' and exists (
            select 1 from jsonb_array_elements_text(new.answer_key -> q.question_key -> 'accept') a where a not in ('TRUE', 'FALSE', 'NOT GIVEN')))
      or (q.group_type = 'ynng' and exists (
            select 1 from jsonb_array_elements_text(new.answer_key -> q.question_key -> 'accept') a where a not in ('YES', 'NO', 'NOT GIVEN')));
  if v_bad is not null then
    raise exception 'questions without a valid answer and explanation: %', v_bad using errcode = '23514';
  end if;
  select string_agg(k, ', ') into v_bad from jsonb_object_keys(new.answer_key) k
   where k not in (select question_key from public.reading_questions(new.body));
  if v_bad is not null then
    raise exception 'answers for unknown questions: %', v_bad using errcode = '23514';
  end if;
  return new;
end $$;
create trigger reading_tests_guard before insert or update on public.reading_tests
  for each row execute function public.reading_tests_guard();

-- ---------------------------------------------------------------------
-- Scoring helpers
-- ---------------------------------------------------------------------

-- Lower case, single spaces, no surrounding punctuation.
create or replace function public.reading_normalize(p text)
returns text language sql immutable set search_path = '' as $$
  select pg_catalog.btrim(pg_catalog.regexp_replace(pg_catalog.lower(coalesce(p, '')), '\s+', ' ', 'g'), ' .,;:!?"''()');
$$;

create or replace function public.reading_word_count(p text)
returns int language sql immutable set search_path = '' as $$
  select coalesce(pg_catalog.array_length(pg_catalog.regexp_split_to_array(public.reading_normalize(p), ' '), 1), 0)
   where public.reading_normalize(p) <> ''
  union all select 0 limit 1;
$$;

create or replace function public.reading_is_correct(p_type text, p_word_limit int, p_response text, p_accept jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select case
    when public.reading_normalize(p_response) = '' then false
    when p_type = 'completion' then
      (p_word_limit is null or public.reading_word_count(p_response) <= p_word_limit)
      and public.reading_normalize(p_response) in (
        select public.reading_normalize(a) from pg_catalog.jsonb_array_elements_text(p_accept) a)
    else pg_catalog.upper(pg_catalog.btrim(p_response)) in (
        select pg_catalog.upper(a) from pg_catalog.jsonb_array_elements_text(p_accept) a)
  end;
$$;

-- Academic Reading: raw score out of 40 -> band. Smaller sets are scaled to 40.
create or replace function public.ielts_reading_band(p_raw int, p_total int)
returns numeric language sql immutable set search_path = '' as $$
  with s as (select case when p_total > 0 then round(p_raw * 40.0 / p_total)::int else 0 end as r)
  select case
    when r >= 39 then 9.0 when r >= 37 then 8.5 when r >= 35 then 8.0 when r >= 33 then 7.5
    when r >= 30 then 7.0 when r >= 27 then 6.5 when r >= 23 then 6.0 when r >= 19 then 5.5
    when r >= 15 then 5.0 when r >= 13 then 4.5 when r >= 10 then 4.0 when r >= 8 then 3.5
    when r >= 6 then 3.0 when r >= 4 then 2.5 when r >= 1 then 2.0 else 0 end
  from s;
$$;

-- ---------------------------------------------------------------------
-- Learner data
-- ---------------------------------------------------------------------
create table public.reading_attempts (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  test_id          uuid not null references public.reading_tests (id) on delete cascade,
  test_version     int not null,
  started_at       timestamptz not null default now(),
  deadline_at      timestamptz not null,
  finished_at      timestamptz,
  finish_reason    text check (finish_reason in ('submitted', 'time_up')),
  question_count   int not null check (question_count > 0),
  raw_score        int check (raw_score >= 0),
  band_estimate    numeric(2, 1),
  -- { "<type>": { "correct": n, "total": n } }
  breakdown        jsonb,
  -- Answer key used for scoring, so the review stays stable if the test is edited.
  answer_snapshot  jsonb,
  xp_awarded       int not null default 0,
  constraint reading_attempt_finished check ((finished_at is null) = (finish_reason is null)),
  constraint reading_attempt_scored check (finished_at is null or raw_score is not null)
);
create unique index reading_attempts_open_idx on public.reading_attempts (user_id, test_id) where finished_at is null;
create index reading_attempts_user_idx on public.reading_attempts (user_id, started_at desc);

create table public.reading_answers (
  attempt_id   uuid not null references public.reading_attempts (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  question_key text not null check (question_key ~ '^[a-z0-9-]{1,40}$'),
  response     text not null check (char_length(response) between 1 and 80),
  is_correct   boolean,
  answered_at  timestamptz not null default now(),
  primary key (attempt_id, question_key)
);

alter table public.reading_tests enable row level security;
alter table public.reading_attempts enable row level security;
alter table public.reading_answers enable row level security;
create policy reading_tests_staff_read on public.reading_tests for select to authenticated using (public.is_staff());
create policy reading_attempts_own_read on public.reading_attempts for select to authenticated using (user_id = (select auth.uid()));
create policy reading_answers_own_read on public.reading_answers for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.reading_tests, public.reading_attempts, public.reading_answers from anon, authenticated;
grant select on public.reading_tests, public.reading_attempts, public.reading_answers to authenticated;
-- Learners still cannot see answer keys of unfinished work: answer_key is not granted.
revoke select on public.reading_tests from authenticated;
grant select (id, slug, exam_type, kind, title, description, topic, duration_seconds, body, source_type, status,
              position, version, published_at, archived_at, created_at, updated_at) on public.reading_tests to authenticated;

-- ---------------------------------------------------------------------
-- Learner API (SECURITY DEFINER; every function checks auth.uid())
-- ---------------------------------------------------------------------

create or replace function public.reading_require_user() returns uuid
language plpgsql stable set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.' using errcode = '42501';
  end if;
  return auth.uid();
end $$;

-- Finishes an attempt: scores every question, stores the band estimate and
-- records progress. Internal; callers check ownership first.
create or replace function public.reading_finish_internal(p_attempt_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare
  a public.reading_attempts;
  t public.reading_tests;
  v_raw int;
  v_band numeric;
  v_breakdown jsonb;
  v_xp int := 0;
  v_seconds int;
begin
  select * into a from public.reading_attempts where id = p_attempt_id for update;
  if a.finished_at is not null then return; end if;
  select * into t from public.reading_tests where id = a.test_id;

  update public.reading_answers r
     set is_correct = public.reading_is_correct(q.group_type, q.word_limit, r.response, t.answer_key -> q.question_key -> 'accept')
    from public.reading_questions(t.body) q
   where r.attempt_id = a.id and r.question_key = q.question_key;

  select count(*)::int into v_raw from public.reading_answers r where r.attempt_id = a.id and r.is_correct;
  select jsonb_object_agg(x.group_type, jsonb_build_object('correct', x.correct, 'total', x.total))
    into v_breakdown
    from (select q.group_type, count(*) filter (where r.is_correct) as correct, count(*) as total
            from public.reading_questions(t.body) q
            left join public.reading_answers r on r.attempt_id = a.id and r.question_key = q.question_key
           group by q.group_type) x;
  v_raw := coalesce(v_raw, 0);
  v_band := public.ielts_reading_band(v_raw, a.question_count);
  v_seconds := greatest(0, extract(epoch from least(now(), a.deadline_at) - a.started_at)::int);

  -- One graded answer per question (no XP: metadata.attempt_id), for accuracy analytics.
  perform public.record_learning_event(
    a.user_id, 'exercise_answered', 'reading:' || a.id || ':' || q.question_key, 'reading', 'reading_test',
    t.slug || ':' || q.question_key, coalesce(r.is_correct, false), null, 0,
    array['reading:' || q.group_type], jsonb_build_object('attempt_id', a.id), null, now())
    from public.reading_questions(t.body) q
    left join public.reading_answers r on r.attempt_id = a.id and r.question_key = q.question_key;

  select e.xp_awarded into v_xp from public.record_learning_event(
    a.user_id, 'reading_completed', 'reading:' || a.id, 'reading', 'reading_test', t.slug, null,
    round(v_raw::numeric / a.question_count, 4), v_seconds, array['reading'],
    jsonb_build_object('attempt_id', a.id, 'raw', v_raw, 'total', a.question_count, 'band_estimate', v_band),
    null, now()) e;

  update public.reading_attempts
     set finished_at = now(), finish_reason = p_reason, raw_score = v_raw, band_estimate = v_band,
         breakdown = v_breakdown, answer_snapshot = t.answer_key, xp_awarded = coalesce(v_xp, 0)
   where id = a.id;
end $$;

-- Published tests with the caller's best result.
create or replace function public.reading_test_list()
returns table (slug text, kind text, title text, description text, topic text, duration_seconds int,
               question_count int, passage_count int, source_type public.source_type,
               attempts int, best_raw int, best_band numeric, open_attempt boolean)
language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := public.reading_require_user();
begin
  return query
    select t.slug, t.kind, t.title, t.description, t.topic, t.duration_seconds,
           (select count(*)::int from public.reading_questions(t.body)),
           jsonb_array_length(t.body -> 'passages'), t.source_type,
           (select count(*)::int from public.reading_attempts a where a.user_id = v_uid and a.test_id = t.id and a.finished_at is not null),
           (select max(a.raw_score) from public.reading_attempts a where a.user_id = v_uid and a.test_id = t.id),
           (select max(a.band_estimate) from public.reading_attempts a where a.user_id = v_uid and a.test_id = t.id),
           exists (select 1 from public.reading_attempts a where a.user_id = v_uid and a.test_id = t.id
                     and a.finished_at is null and a.deadline_at > now())
      from public.reading_tests t
     where t.status = 'published'
     order by t.position, t.title;
end $$;

-- The test (without answers) and the caller's open attempt, if any.
create or replace function public.reading_test_get(p_slug text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := public.reading_require_user();
  t public.reading_tests;
  a public.reading_attempts;
begin
  select * into t from public.reading_tests where slug = p_slug and status = 'published';
  if t.id is null then return null; end if;
  select * into a from public.reading_attempts where user_id = v_uid and test_id = t.id and finished_at is null;
  if a.id is not null and now() > a.deadline_at + interval '30 seconds' then
    perform public.reading_finish_internal(a.id, 'time_up');
    a := null;
  end if;
  return jsonb_build_object(
    'test', jsonb_build_object('slug', t.slug, 'kind', t.kind, 'title', t.title, 'description', t.description,
                               'duration_seconds', t.duration_seconds, 'source_type', t.source_type, 'body', t.body),
    'attempt', case when a.id is null then null else jsonb_build_object(
       'id', a.id, 'started_at', a.started_at, 'deadline_at', a.deadline_at,
       'answers', coalesce((select jsonb_object_agg(r.question_key, r.response) from public.reading_answers r where r.attempt_id = a.id), '{}'::jsonb))
    end);
end $$;

create or replace function public.reading_attempt_start(p_slug text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := public.reading_require_user();
  t public.reading_tests;
  v_id uuid;
begin
  select * into t from public.reading_tests where slug = p_slug and status = 'published';
  if t.id is null then raise exception 'Test not found.' using errcode = 'P0002'; end if;
  perform pg_advisory_xact_lock(hashtextextended('reading:' || v_uid || ':' || t.id, 0));
  select id into v_id from public.reading_attempts
   where user_id = v_uid and test_id = t.id and finished_at is null and deadline_at + interval '30 seconds' >= now();
  if v_id is not null then return v_id; end if;
  perform public.reading_finish_internal(id, 'time_up') from public.reading_attempts
   where user_id = v_uid and test_id = t.id and finished_at is null;
  insert into public.reading_attempts (user_id, test_id, test_version, deadline_at, question_count)
  values (v_uid, t.id, t.version, now() + make_interval(secs => t.duration_seconds),
          (select count(*) from public.reading_questions(t.body)))
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.reading_answer_save(p_attempt_id uuid, p_question_key text, p_response text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := public.reading_require_user();
  a public.reading_attempts;
  v_response text := btrim(regexp_replace(coalesce(p_response, ''), '\s+', ' ', 'g'));
begin
  select * into a from public.reading_attempts where id = p_attempt_id and user_id = v_uid;
  if a.id is null then raise exception 'Attempt not found.' using errcode = 'P0002'; end if;
  if a.finished_at is not null then raise exception 'This attempt is already finished.' using errcode = 'P0001'; end if;
  if now() > a.deadline_at + interval '30 seconds' then raise exception 'Time is up.' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.reading_tests t, public.reading_questions(t.body) q
                  where t.id = a.test_id and q.question_key = p_question_key) then
    raise exception 'Unknown question.' using errcode = '22023';
  end if;
  if char_length(v_response) > 80 then raise exception 'Answers are at most 80 characters.' using errcode = '22001'; end if;
  if v_response = '' then
    delete from public.reading_answers where attempt_id = a.id and question_key = p_question_key;
  else
    insert into public.reading_answers (attempt_id, user_id, question_key, response)
    values (a.id, v_uid, p_question_key, v_response)
    on conflict (attempt_id, question_key) do update set response = excluded.response, answered_at = now();
  end if;
end $$;

create or replace function public.reading_attempt_finish(p_attempt_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := public.reading_require_user();
  a public.reading_attempts;
begin
  select * into a from public.reading_attempts where id = p_attempt_id and user_id = v_uid;
  if a.id is null then raise exception 'Attempt not found.' using errcode = 'P0002'; end if;
  if a.finished_at is null then
    perform public.reading_finish_internal(a.id, case when now() > a.deadline_at + interval '30 seconds' then 'time_up' else 'submitted' end);
  end if;
  return a.id;
end $$;

-- Review of a finished attempt: every question with the learner's answer,
-- the accepted answers and the explanation.
create or replace function public.reading_attempt_result(p_attempt_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := public.reading_require_user();
  a public.reading_attempts;
  t public.reading_tests;
begin
  select * into a from public.reading_attempts where id = p_attempt_id and user_id = v_uid and finished_at is not null;
  if a.id is null then return null; end if;
  select * into t from public.reading_tests where id = a.test_id;
  return jsonb_build_object(
    'attempt', jsonb_build_object('id', a.id, 'started_at', a.started_at, 'finished_at', a.finished_at,
       'finish_reason', a.finish_reason, 'raw_score', a.raw_score, 'question_count', a.question_count,
       'band_estimate', a.band_estimate, 'breakdown', a.breakdown, 'xp_awarded', a.xp_awarded,
       'test_changed', a.test_version <> t.version),
    'test', jsonb_build_object('slug', t.slug, 'title', t.title, 'kind', t.kind, 'body', t.body),
    'review', (select jsonb_object_agg(q.question_key, jsonb_build_object(
                  'response', r.response, 'correct', coalesce(r.is_correct, false),
                  'accept', a.answer_snapshot -> q.question_key -> 'accept',
                  'explanation', a.answer_snapshot -> q.question_key ->> 'explanation'))
                 from public.reading_questions(t.body) q
                 left join public.reading_answers r on r.attempt_id = a.id and r.question_key = q.question_key));
end $$;

-- The caller's finished attempts, newest first.
create or replace function public.reading_attempt_history(p_limit int default 20)
returns table (attempt_id uuid, slug text, title text, finished_at timestamptz, raw_score int,
               question_count int, band_estimate numeric)
language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := public.reading_require_user();
begin
  return query
    select a.id, t.slug, t.title, a.finished_at, a.raw_score, a.question_count, a.band_estimate
      from public.reading_attempts a join public.reading_tests t on t.id = a.test_id
     where a.user_id = v_uid and a.finished_at is not null
     order by a.finished_at desc
     limit least(greatest(p_limit, 1), 100);
end $$;

revoke execute on function
  public.reading_questions(jsonb), public.reading_tests_guard(), public.reading_normalize(text),
  public.reading_word_count(text), public.reading_is_correct(text, int, text, jsonb),
  public.ielts_reading_band(int, int), public.reading_require_user(),
  public.reading_finish_internal(uuid, text),
  public.reading_test_list(), public.reading_test_get(text), public.reading_attempt_start(text),
  public.reading_answer_save(uuid, text, text), public.reading_attempt_finish(uuid),
  public.reading_attempt_result(uuid), public.reading_attempt_history(int)
from public, anon;
revoke execute on function public.reading_finish_internal(uuid, text) from authenticated;
grant execute on function
  public.reading_test_list(), public.reading_test_get(text), public.reading_attempt_start(text),
  public.reading_answer_save(uuid, text, text), public.reading_attempt_finish(uuid),
  public.reading_attempt_result(uuid), public.reading_attempt_history(int),
  public.reading_questions(jsonb), public.ielts_reading_band(int, int)
to authenticated;
