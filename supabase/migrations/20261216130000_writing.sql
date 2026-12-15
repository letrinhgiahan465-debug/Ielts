-- =====================================================================
-- Shino IELTS: Academic Writing practice with AI feedback.
--
-- Security model
--   * Prompts: learners read published rows; written through migrations.
--   * Submissions: learners read only their own rows (RLS) and create them
--     only through writing_submit(), which checks the prompt, the length
--     and a daily limit. Feedback and band estimates are written only by
--     writing_record_feedback(), which only service_role may execute: the
--     server calls the AI model and records the result, so the browser can
--     never set its own feedback or band.
--   * XP is paid for finishing a task at the minimum length, never for the
--     AI's band estimate (learning_events_writing_ungraded).
-- Bands are AI estimates on the four public criteria and are labelled as
-- such in the app; they are not official IELTS scores.
-- =====================================================================

create table public.writing_prompts (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  exam_type          public.ielts_exam_type not null default 'academic',
  task               smallint not null check (task in (1, 2)),
  title              text not null check (char_length(title) between 1 and 120),
  prompt             text not null check (char_length(prompt) between 20 and 2000),
  -- Task 1 visual as data (rendered as a chart and given to the AI as a table).
  visual             jsonb check (visual is null or jsonb_typeof(visual) = 'object'),
  min_words          smallint not null check (min_words in (150, 250)),
  suggested_minutes  smallint not null check (suggested_minutes between 10 and 60),
  topic              text not null default '' check (char_length(topic) <= 80),
  source_type        public.source_type not null default 'original',
  status             public.content_status not null default 'draft',
  position           int not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check ((task = 1) = (visual is not null)),
  check (min_words = case task when 1 then 150 else 250 end)
);

create trigger writing_prompts_touch before update on public.writing_prompts
  for each row execute function public.srs_touch_updated_at();

alter table public.writing_prompts enable row level security;
create policy "Read published writing prompts" on public.writing_prompts
  for select to authenticated using (status = 'published' or public.is_staff());

create table public.writing_submissions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  prompt_id       uuid not null references public.writing_prompts (id) on delete cascade,
  essay           text not null check (char_length(essay) between 1 and 8000),
  word_count      integer not null check (word_count >= 0),
  status          text not null default 'pending' check (status in ('pending', 'scored', 'failed')),
  feedback        jsonb check (feedback is null or (jsonb_typeof(feedback) = 'object' and pg_column_size(feedback) <= 32768)),
  band_task       numeric(2, 1) check (band_task is null or public.is_ielts_band(band_task)),
  band_coherence  numeric(2, 1) check (band_coherence is null or public.is_ielts_band(band_coherence)),
  band_lexical    numeric(2, 1) check (band_lexical is null or public.is_ielts_band(band_lexical)),
  band_grammar    numeric(2, 1) check (band_grammar is null or public.is_ielts_band(band_grammar)),
  band_overall    numeric(2, 1) check (band_overall is null or public.is_ielts_band(band_overall)),
  model           text check (char_length(model) <= 80),
  error           text check (char_length(error) <= 300),
  xp_awarded      integer not null default 0,
  created_at      timestamptz not null default now(),
  scored_at       timestamptz,
  check ((status = 'scored') = (feedback is not null and band_overall is not null))
);

create index writing_submissions_user_idx on public.writing_submissions (user_id, created_at desc);

alter table public.writing_submissions enable row level security;
create policy "Learners read own writing" on public.writing_submissions
  for select to authenticated using (user_id = auth.uid());

-- Same rule as countWords() in src/domain/writing: whitespace-separated tokens.
create or replace function public.writing_word_count(p_text text)
returns integer language sql immutable set search_path = '' as $$
  select case when btrim(coalesce(p_text, '')) = '' then 0
              else cardinality(regexp_split_to_array(btrim(p_text), '\s+')) end
$$;

-- IELTS rounding: the mean of the four criteria to the nearest half band,
-- with .25 rounding up to .5 and .75 up to the next whole band.
create or replace function public.ielts_mean_band(p_a numeric, p_b numeric, p_c numeric, p_d numeric)
returns numeric language sql immutable set search_path = '' as $$
  select (floor(((p_a + p_b + p_c + p_d) / 4) * 2 + 0.5) / 2)::numeric(2, 1)
$$;

-- -----------------------------------------------------------------------------
-- Learner API
-- -----------------------------------------------------------------------------

create or replace function public.writing_submit(p_slug text, p_essay text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_prompt public.writing_prompts%rowtype;
  v_words integer;
  v_today integer;
  v_id uuid;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select * into v_prompt from public.writing_prompts where slug = p_slug and status = 'published';
  if not found then
    raise exception 'prompt_not_found' using errcode = 'P0002';
  end if;
  if char_length(coalesce(p_essay, '')) > 8000 then
    raise exception 'essay_too_long' using errcode = '22001';
  end if;
  v_words := public.writing_word_count(p_essay);
  if v_words < 50 then
    raise exception 'essay_too_short' using errcode = '22023';
  end if;
  -- One essay is marked at a time.
  if exists (select 1 from public.writing_submissions
             where user_id = v_user and status = 'pending' and created_at > now() - interval '5 minutes') then
    raise exception 'submission_in_progress' using errcode = 'P0001';
  end if;
  -- Daily limit on AI marking (failed or abandoned attempts do not count).
  select count(*) into v_today from public.writing_submissions
    where user_id = v_user and created_at > now() - interval '24 hours'
      and (status = 'scored' or (status = 'pending' and created_at > now() - interval '5 minutes'));
  if v_today >= 6 then
    raise exception 'daily_limit' using errcode = 'P0001';
  end if;
  insert into public.writing_submissions (user_id, prompt_id, essay, word_count)
  values (v_user, v_prompt.id, btrim(p_essay), v_words)
  returning id into v_id;
  return v_id;
end;
$$;

-- Published prompts with the learner's history on each.
create or replace function public.writing_prompt_list()
returns table (slug text, task smallint, title text, topic text, min_words smallint, suggested_minutes smallint,
               source_type public.source_type, attempts integer, best_overall numeric)
language sql stable security invoker set search_path = '' as $$
  select p.slug, p.task, p.title, p.topic, p.min_words, p.suggested_minutes, p.source_type,
         count(s.id) filter (where s.status = 'scored')::integer,
         max(s.band_overall)
    from public.writing_prompts p
    left join public.writing_submissions s on s.prompt_id = p.id and s.user_id = auth.uid()
   where p.status = 'published'
   group by p.id
   order by p.task, p.position, p.title
$$;

-- AI marking left today (same window as writing_submit).
create or replace function public.writing_quota_left()
returns integer language sql stable security invoker set search_path = '' as $$
  select greatest(0, 6 - count(*))::integer from public.writing_submissions
   where user_id = auth.uid() and created_at > now() - interval '24 hours'
     and (status = 'scored' or (status = 'pending' and created_at > now() - interval '5 minutes'))
$$;

-- -----------------------------------------------------------------------------
-- Server API (service_role only)
-- -----------------------------------------------------------------------------

create or replace function public.writing_record_feedback(
  p_submission_id uuid,
  p_feedback jsonb,
  p_band_task numeric,
  p_band_coherence numeric,
  p_band_lexical numeric,
  p_band_grammar numeric,
  p_model text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.writing_submissions%rowtype;
  p public.writing_prompts%rowtype;
  v_overall numeric;
  v_xp integer := 0;
begin
  select * into s from public.writing_submissions where id = p_submission_id for update;
  if not found then
    raise exception 'submission_not_found' using errcode = 'P0002';
  end if;
  if s.status <> 'pending' then
    return jsonb_build_object('status', s.status, 'band_overall', s.band_overall, 'xp_awarded', s.xp_awarded);
  end if;
  select * into p from public.writing_prompts where id = s.prompt_id;
  v_overall := public.ielts_mean_band(p_band_task, p_band_coherence, p_band_lexical, p_band_grammar);

  if s.word_count >= p.min_words then
    select e.xp_awarded into v_xp from public.record_learning_event(
      s.user_id, 'writing_submitted', 'writing:' || s.id, 'writing', 'writing_prompt', p.slug, null, null,
      0, array['writing:task' || p.task],
      jsonb_build_object('submission_id', s.id, 'task', p.task, 'words', s.word_count), null, now()) e;
  end if;

  update public.writing_submissions set
    status = 'scored', feedback = p_feedback,
    band_task = p_band_task, band_coherence = p_band_coherence,
    band_lexical = p_band_lexical, band_grammar = p_band_grammar,
    band_overall = v_overall, model = p_model, xp_awarded = coalesce(v_xp, 0), scored_at = now()
  where id = s.id;

  return jsonb_build_object('status', 'scored', 'band_overall', v_overall, 'xp_awarded', coalesce(v_xp, 0));
end;
$$;

create or replace function public.writing_mark_failed(p_submission_id uuid, p_error text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.writing_submissions set status = 'failed', error = left(p_error, 300)
   where id = p_submission_id and status = 'pending'
$$;

-- -----------------------------------------------------------------------------
-- Privileges (explicit: new Supabase projects grant nothing by default)
-- -----------------------------------------------------------------------------
revoke all on public.writing_prompts, public.writing_submissions from anon, authenticated;
grant select on public.writing_prompts, public.writing_submissions to authenticated;
grant select, insert, update, delete on public.writing_prompts, public.writing_submissions to service_role;

revoke execute on function
  public.writing_word_count(text), public.ielts_mean_band(numeric, numeric, numeric, numeric),
  public.writing_submit(text, text), public.writing_prompt_list(), public.writing_quota_left(),
  public.writing_record_feedback(uuid, jsonb, numeric, numeric, numeric, numeric, text),
  public.writing_mark_failed(uuid, text)
from public, anon;
revoke execute on function
  public.writing_record_feedback(uuid, jsonb, numeric, numeric, numeric, numeric, text),
  public.writing_mark_failed(uuid, text)
from authenticated;
grant execute on function
  public.writing_word_count(text), public.ielts_mean_band(numeric, numeric, numeric, numeric),
  public.writing_submit(text, text), public.writing_prompt_list(), public.writing_quota_left()
to authenticated;
grant execute on function
  public.writing_record_feedback(uuid, jsonb, numeric, numeric, numeric, numeric, text),
  public.writing_mark_failed(uuid, text)
to service_role;
