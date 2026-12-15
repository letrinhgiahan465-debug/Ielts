-- =====================================================================
-- Shino IELTS: academic vocabulary and spaced repetition (FSRS-6).
--
-- Adapted from Shino Chinese's vocabulary module. Words are grouped in
-- topic sets; a learner adds a set (or one word) to their review queue.
--
-- Security model
--   * Content (vocabulary_topics, vocabulary): learners read published
--     rows; writes happen through migrations (admin editing comes later).
--   * Learner data: each learner reads only their own rows (RLS).
--   * Review state and history are written ONLY by record_review(), which
--     only service_role may execute. The server verifies the session and
--     recomputes the FSRS schedule itself, so the browser never sets due
--     dates, mastery or XP.
-- Content labelling: words are common English; IPA is British English;
-- example sentences and Vietnamese meanings are written for Shino
-- (source_type 'original').
-- =====================================================================

create table public.vocabulary_topics (
  key          text primary key check (key ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(key) <= 60),
  title        text not null check (char_length(title) between 1 and 120),
  description  text not null default '' check (char_length(description) <= 500),
  skill        text not null default 'general' check (skill in ('general', 'writing_task1', 'writing_task2', 'speaking', 'reading', 'listening')),
  position     int not null default 0,
  status       public.content_status not null default 'draft',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.vocabulary (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  topic_key       text not null references public.vocabulary_topics (key) on update cascade,
  headword        text not null check (char_length(headword) between 1 and 80),
  ipa             text not null check (char_length(ipa) between 3 and 80),
  part_of_speech  text not null check (part_of_speech in ('noun', 'verb', 'adjective', 'adverb', 'phrase', 'preposition', 'conjunction')),
  meaning_vi      text not null check (char_length(meaning_vi) between 1 and 200),
  definition_en   text not null check (char_length(definition_en) between 1 and 300),
  example_en      text not null check (char_length(example_en) between 1 and 400),
  example_vi      text not null default '' check (char_length(example_vi) <= 400),
  collocations    text[] not null default '{}' check (cardinality(collocations) <= 8),
  band            smallint not null default 7 check (band between 5 and 9),
  source_type     public.source_type not null default 'original',
  status          public.content_status not null default 'draft',
  position        int not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index vocabulary_topic_idx on public.vocabulary (topic_key, position);

-- -----------------------------------------------------------------------------
-- Shared timestamp trigger
-- -----------------------------------------------------------------------------

create or replace function public.srs_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;


create trigger vocabulary_topics_touch before update on public.vocabulary_topics
  for each row execute function public.srs_touch_updated_at();
create trigger vocabulary_touch before update on public.vocabulary
  for each row execute function public.srs_touch_updated_at();

alter table public.vocabulary_topics enable row level security;
alter table public.vocabulary enable row level security;
create policy "Read published topics" on public.vocabulary_topics
  for select to authenticated using (status = 'published' or public.is_staff());
create policy "Read published words" on public.vocabulary
  for select to authenticated using (status = 'published' or public.is_staff());

-- -----------------------------------------------------------------------------
-- Learner settings
-- -----------------------------------------------------------------------------

create table public.srs_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  new_per_day smallint not null default 10 check (new_per_day between 0 and 100),
  max_reviews_per_day smallint not null default 200 check (max_reviews_per_day between 10 and 1000),
  desired_retention numeric(3, 2) not null default 0.90 check (desired_retention between 0.70 and 0.97),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.srs_settings enable row level security;

create policy "Learners read own SRS settings" on public.srs_settings
  for select to authenticated using (user_id = auth.uid());
create policy "Learners create own SRS settings" on public.srs_settings
  for insert to authenticated with check (user_id = auth.uid());
create policy "Learners update own SRS settings" on public.srs_settings
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create trigger srs_settings_touch before update on public.srs_settings
  for each row execute function public.srs_touch_updated_at();

-- -----------------------------------------------------------------------------
-- Review cards (one per learner and word)
-- -----------------------------------------------------------------------------

create type public.srs_card_state as enum ('new', 'learning', 'review', 'relearning');

create table public.vocabulary_reviews (
  user_id uuid not null references public.profiles (id) on delete cascade,
  vocabulary_id uuid not null references public.vocabulary (id) on delete cascade,
  state public.srs_card_state not null default 'new',
  stability double precision not null default 0 check (stability >= 0 and stability <= 36500),
  difficulty double precision not null default 0 check (difficulty = 0 or difficulty between 1 and 10),
  due_at timestamptz not null default now(),
  last_reviewed_at timestamptz,
  reps integer not null default 0 check (reps >= 0),
  lapses integer not null default 0 check (lapses >= 0),
  learning_step smallint not null default 0 check (learning_step >= 0),
  scheduled_days integer not null default 0 check (scheduled_days >= 0),
  -- How the word entered the queue.
  added_from text not null default 'topic' check (added_from in ('topic', 'manual')),
  added_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, vocabulary_id),
  -- A new card has never been answered; any other state has.
  check ((state = 'new') = (reps = 0))
);

create index vocabulary_reviews_due_idx on public.vocabulary_reviews (user_id, due_at);
create index vocabulary_reviews_state_idx on public.vocabulary_reviews (user_id, state, added_at);

alter table public.vocabulary_reviews enable row level security;

-- Read only. There are deliberately no insert/update/delete policies:
-- writes happen through add_topic_to_review, add_vocabulary_to_review and record_review.
create policy "Learners read own review cards" on public.vocabulary_reviews
  for select to authenticated using (user_id = auth.uid());

create trigger vocabulary_reviews_touch before update on public.vocabulary_reviews
  for each row execute function public.srs_touch_updated_at();

-- -----------------------------------------------------------------------------
-- Review history (append-only)
-- -----------------------------------------------------------------------------

create table public.review_logs (
  -- Generated by the client per answer, so retries are idempotent.
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  vocabulary_id uuid not null references public.vocabulary (id) on delete cascade,
  rating smallint not null check (rating between 1 and 4),
  state_before public.srs_card_state not null,
  state_after public.srs_card_state not null check (state_after <> 'new'),
  stability_before double precision not null,
  stability_after double precision not null,
  difficulty_before double precision not null,
  difficulty_after double precision not null,
  due_before timestamptz not null,
  due_after timestamptz not null,
  elapsed_days integer not null check (elapsed_days >= 0),
  scheduled_days integer not null check (scheduled_days >= 0),
  -- Predicted recall just before the answer (null for a new word).
  retrievability double precision check (retrievability is null or retrievability between 0 and 1),
  -- Time from showing the card to revealing the answer, and to rating it.
  reveal_ms integer not null check (reveal_ms between 0 and 3600000),
  answer_ms integer not null check (answer_ms between 0 and 3600000),
  reviewed_at timestamptz not null default now(),
  -- Learner-local study date (04:00 rollover), computed by the server.
  study_date date not null
);

create index review_logs_user_time_idx on public.review_logs (user_id, reviewed_at desc);
create index review_logs_user_date_idx on public.review_logs (user_id, study_date);
create index review_logs_user_word_idx on public.review_logs (user_id, vocabulary_id, reviewed_at desc);

alter table public.review_logs enable row level security;

create policy "Learners read own review history" on public.review_logs
  for select to authenticated using (user_id = auth.uid());

create or replace function public.review_logs_block_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'review_logs is append-only' using errcode = '42501';
end;
$$;

create trigger review_logs_append_only before update on public.review_logs
  for each row execute function public.review_logs_block_update();


-- -----------------------------------------------------------------------------
-- Mastery and difficult-word rules
-- Mirrors src/domain/srs/mastery.ts; both are tested against the same cases.
-- -----------------------------------------------------------------------------

create or replace function public.srs_mastery_level(p_state public.srs_card_state, p_stability double precision)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_state is null or p_state = 'new' then 'not_started'
    when p_state in ('learning', 'relearning') then 'learning'
    when p_stability >= 21 then 'mastered'
    when p_stability >= 7 then 'known'
    else 'familiar'
  end
$$;

create or replace function public.srs_is_difficult(p_lapses integer, p_difficulty double precision, p_reps integer)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p_lapses >= 3 or (p_reps >= 3 and p_difficulty >= 8), false)
$$;

-- -----------------------------------------------------------------------------
-- Adding words to a learner's queue
-- -----------------------------------------------------------------------------

-- A learner adds every published word of a topic to their own queue.
create or replace function public.add_topic_to_review(p_topic text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_count integer;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  insert into public.vocabulary_reviews (user_id, vocabulary_id, added_from, added_at)
  select v_user, v.id, 'topic', now() + make_interval(secs => v.position / 1000.0)
  from public.vocabulary v
  join public.vocabulary_topics t on t.key = v.topic_key and t.status = 'published'
  where v.topic_key = p_topic and v.status = 'published'
  on conflict (user_id, vocabulary_id) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- A learner adds a published word from the dictionary to their own queue.
create or replace function public.add_vocabulary_to_review(p_vocabulary_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_count integer;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  insert into public.vocabulary_reviews (user_id, vocabulary_id, added_from)
  select v_user, v.id, 'manual'
  from public.vocabulary v
  where v.id = p_vocabulary_id and v.status = 'published'
  on conflict (user_id, vocabulary_id) do nothing;
  get diagnostics v_count = row_count;
  return v_count = 1;
end;
$$;

revoke execute on function public.add_vocabulary_to_review(uuid) from public, anon;
grant execute on function public.add_vocabulary_to_review(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Recording a review (server only)
-- -----------------------------------------------------------------------------

create or replace function public.record_review(
  p_user_id uuid,
  p_review_id uuid,
  p_vocabulary_id uuid,
  p_expected_reps integer,
  p_rating smallint,
  p_state public.srs_card_state,
  p_stability double precision,
  p_difficulty double precision,
  p_due_at timestamptz,
  p_learning_step smallint,
  p_scheduled_days integer,
  p_lapses integer,
  p_elapsed_days integer,
  p_retrievability double precision,
  p_reveal_ms integer,
  p_answer_ms integer,
  p_reviewed_at timestamptz,
  p_study_date date
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_card public.vocabulary_reviews%rowtype;
  v_existing public.review_logs%rowtype;
  v_recent integer;
  v_mastery text;
  v_difficult boolean;
begin
  -- Idempotency: the same client review id returns the stored result.
  select * into v_existing from public.review_logs where id = p_review_id;
  if found then
    if v_existing.user_id <> p_user_id or v_existing.vocabulary_id <> p_vocabulary_id then
      raise exception 'review_id_conflict' using errcode = '23505';
    end if;
    select * into v_card from public.vocabulary_reviews
      where user_id = p_user_id and vocabulary_id = p_vocabulary_id;
    return jsonb_build_object(
      'status', 'duplicate',
      'state', v_card.state,
      'due_at', v_card.due_at,
      'scheduled_days', v_card.scheduled_days,
      'mastery', public.srs_mastery_level(v_card.state, v_card.stability),
      'is_difficult', public.srs_is_difficult(v_card.lapses, v_card.difficulty, v_card.reps));
  end if;

  if p_rating not between 1 and 4 or p_state = 'new' then
    raise exception 'invalid_review' using errcode = '22023';
  end if;

  -- Rate limit: at most 60 answers per learner per minute.
  select count(*) into v_recent from public.review_logs
    where user_id = p_user_id and reviewed_at > p_reviewed_at - interval '1 minute';
  if v_recent >= 60 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  select * into v_card from public.vocabulary_reviews
    where user_id = p_user_id and vocabulary_id = p_vocabulary_id
    for update;
  if not found then
    raise exception 'card_not_found' using errcode = 'P0002';
  end if;
  -- Optimistic concurrency: the schedule was computed from this exact version.
  if v_card.reps <> p_expected_reps then
    raise exception 'stale_card' using errcode = '40001';
  end if;

  update public.vocabulary_reviews set
    state = p_state,
    stability = p_stability,
    difficulty = p_difficulty,
    due_at = p_due_at,
    last_reviewed_at = p_reviewed_at,
    reps = v_card.reps + 1,
    lapses = p_lapses,
    learning_step = p_learning_step,
    scheduled_days = p_scheduled_days
  where user_id = p_user_id and vocabulary_id = p_vocabulary_id;

  insert into public.review_logs (
    id, user_id, vocabulary_id, rating,
    state_before, state_after, stability_before, stability_after,
    difficulty_before, difficulty_after, due_before, due_after,
    elapsed_days, scheduled_days, retrievability, reveal_ms, answer_ms,
    reviewed_at, study_date)
  values (
    p_review_id, p_user_id, p_vocabulary_id, p_rating,
    v_card.state, p_state, v_card.stability, p_stability,
    v_card.difficulty, p_difficulty, v_card.due_at, p_due_at,
    p_elapsed_days, p_scheduled_days, p_retrievability, p_reveal_ms, p_answer_ms,
    p_reviewed_at, p_study_date);

  v_mastery := public.srs_mastery_level(p_state, p_stability);
  v_difficult := public.srs_is_difficult(p_lapses, p_difficulty, v_card.reps + 1);

  -- Streaks, XP and analytics (progress module), in the same transaction.
  -- Skipped only while that module's migration is not installed.
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname = 'record_learning_event') then
    perform public.record_learning_event(
      p_user_id => p_user_id,
      p_event_type => 'vocab_reviewed',
      p_idempotency_key => 'review:' || p_review_id::text,
      p_skill => 'vocabulary',
      p_source_type => 'vocabulary',
      p_source_id => p_vocabulary_id::text,
      p_is_correct => p_rating <> 1,
      p_duration_seconds => round(p_answer_ms / 1000.0)::integer,
      p_metadata => jsonb_build_object(
        'rating', p_rating,
        'state', p_state,
        'mastery', v_mastery,
        'due_at', p_due_at,
        'stability', p_stability,
        'lapses', p_lapses,
        'is_difficult', v_difficult),
      p_occurred_at => p_reviewed_at);
  end if;

  return jsonb_build_object(
    'status', 'recorded',
    'state', p_state,
    'due_at', p_due_at,
    'scheduled_days', p_scheduled_days,
    'mastery', v_mastery,
    'is_difficult', v_difficult);
end;
$$;

revoke execute on function public.record_review(
  uuid, uuid, uuid, integer, smallint, public.srs_card_state, double precision, double precision,
  timestamptz, smallint, integer, integer, integer, double precision, integer, integer, timestamptz, date
) from public, anon, authenticated;
grant execute on function public.record_review(
  uuid, uuid, uuid, integer, smallint, public.srs_card_state, double precision, double precision,
  timestamptz, smallint, integer, integer, integer, double precision, integer, integer, timestamptz, date
) to service_role;

-- -----------------------------------------------------------------------------
-- Read functions (security invoker: RLS applies, scoped to auth.uid())
-- -----------------------------------------------------------------------------

-- Today's counts and limits. p_day_start = start of the learner's study day.

create or replace function public.srs_today(p_day_start timestamptz)
returns table (
  new_per_day integer,
  max_reviews_per_day integer,
  desired_retention numeric,
  new_introduced integer,
  reviews_done integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    coalesce(s.new_per_day, 10)::integer,
    coalesce(s.max_reviews_per_day, 200)::integer,
    coalesce(s.desired_retention, 0.90),
    (select count(*) from public.review_logs l
      where l.user_id = auth.uid() and l.reviewed_at >= p_day_start and l.state_before = 'new')::integer,
    (select count(*) from public.review_logs l
      where l.user_id = auth.uid() and l.reviewed_at >= p_day_start and l.state_before = 'review')::integer
  from (select auth.uid() as uid) u
  left join public.srs_settings s on s.user_id = u.uid
$$;

-- The review session: learning steps due now, day reviews due today, then new words.
create or replace function public.get_review_queue(
  p_day_start timestamptz,
  p_review_cutoff timestamptz,
  p_learning_cutoff timestamptz
)
returns table (
  queue text,
  vocabulary_id uuid,
  state public.srs_card_state,
  due_at timestamptz,
  last_reviewed_at timestamptz,
  reps integer,
  lapses integer,
  learning_step smallint,
  scheduled_days integer,
  stability double precision,
  difficulty double precision,
  headword text,
  ipa text,
  part_of_speech text,
  meaning_vi text,
  definition_en text,
  example_en text,
  example_vi text,
  collocations text[]
)
language sql
stable
security invoker
set search_path = ''
as $$
  with today as (
    select * from public.srs_today(p_day_start)
  ),
  picked as (
    (select 'learning'::text as queue, r.*, 1 as bucket
       from public.vocabulary_reviews r
      where r.user_id = auth.uid()
        and r.state in ('learning', 'relearning')
        and r.due_at <= p_learning_cutoff
      order by r.due_at
      limit 200)
    union all
    (select 'review', r.*, 2
       from public.vocabulary_reviews r
      where r.user_id = auth.uid()
        and r.state = 'review'
        and r.due_at < p_review_cutoff
      order by r.due_at
      limit (select greatest(0, max_reviews_per_day - reviews_done) from today))
    union all
    (select 'new', r.*, 3
       from public.vocabulary_reviews r
      where r.user_id = auth.uid()
        and r.state = 'new'
      order by r.added_at, r.vocabulary_id
      limit (select greatest(0, new_per_day - new_introduced) from today))
  )
  select
    p.queue, p.vocabulary_id, p.state, p.due_at, p.last_reviewed_at, p.reps, p.lapses,
    p.learning_step, p.scheduled_days, p.stability, p.difficulty,
    v.headword, v.ipa, v.part_of_speech, v.meaning_vi, v.definition_en, v.example_en, v.example_vi, v.collocations
  from picked p
  join public.vocabulary v on v.id = p.vocabulary_id
  order by p.bucket, p.due_at, p.added_at
$$;

-- Published topics with the learner's progress in each.
create or replace function public.vocabulary_topic_list()
returns table (key text, title text, description text, skill text, words integer,
               queued integer, learned integer, mastered integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select t.key, t.title, t.description, t.skill,
         count(v.id)::integer,
         count(r.vocabulary_id)::integer,
         count(*) filter (where r.state is not null and r.state <> 'new')::integer,
         count(*) filter (where public.srs_mastery_level(r.state, r.stability) = 'mastered')::integer
    from public.vocabulary_topics t
    join public.vocabulary v on v.topic_key = t.key and v.status = 'published'
    left join public.vocabulary_reviews r on r.vocabulary_id = v.id and r.user_id = auth.uid()
   where t.status = 'published'
   group by t.key
   order by t.position, t.title
$$;

-- The words of one topic with the learner's state for each.
create or replace function public.vocabulary_topic_words(p_topic text)
returns table (id uuid, headword text, ipa text, part_of_speech text, meaning_vi text, definition_en text,
               example_en text, example_vi text, collocations text[], band smallint,
               queued boolean, mastery text, due_at timestamptz, is_difficult boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select v.id, v.headword, v.ipa, v.part_of_speech, v.meaning_vi, v.definition_en, v.example_en, v.example_vi,
         v.collocations, v.band, r.vocabulary_id is not null,
         public.srs_mastery_level(r.state, r.stability), r.due_at,
         public.srs_is_difficult(r.lapses, r.difficulty, r.reps)
    from public.vocabulary v
    join public.vocabulary_topics t on t.key = v.topic_key and t.status = 'published'
    left join public.vocabulary_reviews r on r.vocabulary_id = v.id and r.user_id = auth.uid()
   where v.topic_key = p_topic and v.status = 'published'
   order by v.position, v.headword
$$;

-- Words per mastery level, plus difficult-word count, for the learner.
create or replace function public.vocabulary_mastery_summary()
returns table (mastery text, words bigint, difficult bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select public.srs_mastery_level(r.state, r.stability),
         count(*),
         count(*) filter (where public.srs_is_difficult(r.lapses, r.difficulty, r.reps))
    from public.vocabulary_reviews r
   where r.user_id = auth.uid()
   group by 1
$$;

-- Per study-day aggregates of the learner's review history.
create or replace function public.review_daily_stats(p_from date, p_to date)
returns table (
  study_date date,
  reviews bigint,
  passed bigint,
  mature_reviews bigint,
  mature_passed bigint,
  new_introduced bigint,
  answer_ms bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select l.study_date,
         count(*),
         count(*) filter (where l.rating > 1),
         count(*) filter (where l.state_before = 'review'),
         count(*) filter (where l.state_before = 'review' and l.rating > 1),
         count(*) filter (where l.state_before = 'new'),
         coalesce(sum(l.answer_ms), 0)
    from public.review_logs l
   where l.user_id = auth.uid() and l.study_date between p_from and p_to
   group by l.study_date
   order by l.study_date
$$;

-- -----------------------------------------------------------------------------
-- Privileges (explicit: new Supabase projects grant nothing by default)
-- -----------------------------------------------------------------------------
revoke all on public.vocabulary_topics, public.vocabulary, public.srs_settings, public.vocabulary_reviews,
  public.review_logs from anon, authenticated;
grant select on public.vocabulary_topics, public.vocabulary to authenticated;
grant select, insert, update on public.srs_settings to authenticated;
grant select on public.vocabulary_reviews, public.review_logs to authenticated;          -- read only
grant select, insert, update, delete on public.vocabulary_topics, public.vocabulary, public.srs_settings,
  public.vocabulary_reviews to service_role;
grant select, insert, delete on public.review_logs to service_role;                        -- history is never rewritten

revoke execute on function
  public.srs_touch_updated_at(), public.review_logs_block_update(),
  public.srs_mastery_level(public.srs_card_state, double precision),
  public.srs_is_difficult(integer, double precision, integer),
  public.add_topic_to_review(text), public.add_vocabulary_to_review(uuid),
  public.srs_today(timestamptz), public.get_review_queue(timestamptz, timestamptz, timestamptz),
  public.vocabulary_topic_list(), public.vocabulary_topic_words(text),
  public.vocabulary_mastery_summary(), public.review_daily_stats(date, date)
from public, anon;
revoke execute on function public.srs_touch_updated_at(), public.review_logs_block_update() from authenticated;
grant execute on function
  public.srs_mastery_level(public.srs_card_state, double precision),
  public.srs_is_difficult(integer, double precision, integer),
  public.add_topic_to_review(text), public.add_vocabulary_to_review(uuid),
  public.srs_today(timestamptz), public.get_review_queue(timestamptz, timestamptz, timestamptz),
  public.vocabulary_topic_list(), public.vocabulary_topic_words(text),
  public.vocabulary_mastery_summary(), public.review_daily_stats(date, date)
to authenticated;
