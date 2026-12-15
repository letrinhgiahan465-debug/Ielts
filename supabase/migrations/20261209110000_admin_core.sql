-- =====================================================================
-- Admin core: entity registry, write guards, audit log, staff roles and
-- qualifications. Copied from Shino Chinese Academy. The IELTS content
-- migration registers its tables here and attaches the guard and audit
-- triggers; content snapshots and verification arrive with it.
--
-- Security model
--   * Signed-in users never write content tables directly. Every content
--     write goes through the security definer functions in this file and in
--     the content workflow migration, which check the caller's role and set the
--     transaction-local flag shino.admin_write. A trigger on every content
--     table rejects writes from signed-in users that do not carry the flag,
--     so a missing RLS policy or a bug elsewhere cannot bypass review.
--   * Writes with no signed-in user (migrations, seed scripts using the
--     service role) are allowed and still audited.
--   * admin_audit_log is append-only and readable by admins only.
-- =====================================================================

-- ---------- Errors ----------
-- Same shape as engine_error: SQLSTATE P0001, stable code in DETAIL.
create or replace function public.admin_error(p_code text, p_message text)
returns void language plpgsql as $$
begin
  raise exception '%', p_message using errcode = 'P0001', detail = p_code;
end $$;

-- ---------- Role helpers ----------
create or replace function public.current_app_role()
returns public.app_role language sql stable security definer set search_path = public as $$
  select coalesce((select role from public.profiles where id = auth.uid()), 'learner'::public.app_role);
$$;

create or replace function public.can_review()
returns boolean language sql stable security definer set search_path = public as $$
  select public.current_app_role() in ('reviewer', 'admin');
$$;

create or replace function public.require_staff()
returns uuid language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then perform public.admin_error('unauthenticated', 'You must be signed in.'); end if;
  if not public.is_staff() then perform public.admin_error('forbidden', 'You do not have access to the admin area.'); end if;
  return auth.uid();
end $$;

create or replace function public.require_reviewer()
returns uuid language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_staff();
  if not public.can_review() then perform public.admin_error('forbidden', 'Only reviewers and admins can do this.'); end if;
  return auth.uid();
end $$;

create or replace function public.require_admin()
returns uuid language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_staff();
  if not public.is_admin() then perform public.admin_error('forbidden', 'Only admins can do this.'); end if;
  return auth.uid();
end $$;

-- ---------- Entity registry ----------
-- One row per kind of content the admin manages. editable_columns is the
-- whitelist of columns admin functions may write; nothing else (status,
-- version, timestamps, ids) can be set through them.
create table public.content_entity_types (
  entity_type text primary key check (entity_type ~ '^[a-z_]+$'),
  table_name text not null unique,
  parent_type text references public.content_entity_types (entity_type),
  parent_column text,
  editable_columns text[] not null,
  admin_only boolean not null default false,   -- test structure: admins only
  has_workflow boolean not null default true,  -- false: status follows the content that uses it
  position int not null default 0,
  check ((parent_type is null) = (parent_column is null))
);
alter table public.content_entity_types enable row level security;
create policy content_entity_types_staff_read on public.content_entity_types
  for select to authenticated using (public.is_staff());
revoke insert, update, delete on public.content_entity_types from anon, authenticated;

-- Rows are added by the migration that creates each content table.

create or replace function public.entity_meta(p_entity_type text)
returns public.content_entity_types language plpgsql stable security definer set search_path = public as $$
declare r public.content_entity_types;
begin
  select * into r from public.content_entity_types where entity_type = p_entity_type;
  if r.entity_type is null then
    perform public.admin_error('unknown_entity', format('Unknown content type "%s".', p_entity_type));
  end if;
  return r;
end $$;

-- ---------- Write guard ----------
create or replace function public.admin_write_allowed()
returns boolean language sql stable as $$
  select auth.uid() is null or coalesce(current_setting('shino.admin_write', true), '') = 'on';
$$;

-- Runs inside admin functions only: turns the guard off for this transaction.
create or replace function public.admin_begin_write(p_context text)
returns void language plpgsql as $$
begin
  perform set_config('shino.admin_write', 'on', true);
  perform set_config('shino.audit_context', coalesce(p_context, ''), true);
end $$;

create or replace function public.admin_end_write()
returns void language plpgsql as $$
begin
  perform set_config('shino.admin_write', 'off', true);
  perform set_config('shino.audit_context', '', true);
end $$;

create or replace function public.guard_content_write()
returns trigger language plpgsql as $$
begin
  if public.admin_write_allowed() then
    if tg_op = 'INSERT' then
      if to_jsonb(new) ? 'created_by' then new := jsonb_populate_record(new, jsonb_build_object('created_by', auth.uid(), 'updated_by', auth.uid())); end if;
    elsif tg_op = 'UPDATE' then
      if to_jsonb(new) ? 'updated_by' and auth.uid() is not null then
        new := jsonb_populate_record(new, jsonb_build_object('updated_by', auth.uid()));
      end if;
    end if;
    return coalesce(new, old);
  end if;
  perform public.admin_error('use_admin_functions',
    'Content can only be changed through the admin area, so every change is reviewed and logged.');
  return null;
end $$;

-- Content migrations attach this trigger to each table they create:
--   create trigger <table>_admin_guard before insert or update or delete
--     on public.<table> for each row execute function public.guard_content_write();

-- ---------- Audit log ----------
create table public.admin_audit_log (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_id uuid references auth.users (id) on delete set null,
  actor_role public.app_role,
  action text not null,               -- insert | update | delete | workflow.approve | role.change | ...
  table_name text,
  entity_type text,
  entity_id text,
  context text,                        -- the admin operation that caused a row change
  changes jsonb,                       -- update: {column: [old, new]}; insert/delete: the row
  note text
);
create index admin_audit_log_time_idx on public.admin_audit_log (occurred_at desc);
create index admin_audit_log_entity_idx on public.admin_audit_log (entity_type, entity_id, occurred_at desc);
create index admin_audit_log_actor_idx on public.admin_audit_log (actor_id, occurred_at desc);

alter table public.admin_audit_log enable row level security;
create policy admin_audit_log_admin_read on public.admin_audit_log
  for select to authenticated using (public.is_admin());
revoke insert, update, delete, truncate on public.admin_audit_log from anon, authenticated, service_role;
create trigger admin_audit_log_append_only before update or delete on public.admin_audit_log
  for each row execute function public.forbid_update_delete();

create or replace function public.write_audit(
  p_action text, p_entity_type text, p_entity_id text, p_changes jsonb default null,
  p_note text default null, p_table text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.admin_audit_log (actor_id, actor_role, action, table_name, entity_type, entity_id, context, changes, note)
  values (auth.uid(), case when auth.uid() is null then null else public.current_app_role() end,
          p_action, p_table, p_entity_type, p_entity_id,
          nullif(current_setting('shino.audit_context', true), ''), p_changes, p_note);
end $$;

-- Row-level audit for every content table. Updates record only changed columns.
create or replace function public.audit_content_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_changes jsonb;
  v_id text;
  v_type text;
begin
  select entity_type into v_type from public.content_entity_types where table_name = tg_table_name;
  -- Link tables have no id column; they pass their key columns as trigger
  -- arguments, e.g. execute function public.audit_content_change('set_id', 'question_id').
  v_id := coalesce(v_row ->> 'id',
                   (select string_agg(v_row ->> a, ':') from unnest(tg_argv) as a));
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(n.key, jsonb_build_array(v_old -> n.key, n.value)) into v_changes
    from jsonb_each(v_new) n
    where n.value is distinct from v_old -> n.key
      and n.key not in ('version', 'updated_at', 'updated_by');
    if v_changes is null then return null; end if;
  else
    v_changes := v_row;
  end if;
  perform public.write_audit(lower(tg_op), coalesce(v_type, tg_table_name), v_id, v_changes, null, tg_table_name);
  return null;
end $$;

-- Content migrations attach this trigger to each table they create:
--   create trigger <table>_admin_audit after insert or update or delete
--     on public.<table> for each row execute function public.audit_content_change();

-- ---------- Staff qualifications (content governance) ----------
-- Enya's rule: practice content is "verified" only after a qualified IELTS
-- teacher checks it. Vietnamese meanings and tips are checked by a
-- Vietnamese reviewer (the product owner).
create type public.staff_qualification as enum ('english_specialist', 'vietnamese_reviewer');

create table public.staff_qualifications (
  user_id uuid not null references auth.users (id) on delete cascade,
  qualification public.staff_qualification not null,
  note text check (char_length(note) <= 500),   -- e.g. "IELTS teacher, CELTA, 8 years"
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (user_id, qualification)
);
alter table public.staff_qualifications enable row level security;
create policy staff_qualifications_read on public.staff_qualifications
  for select to authenticated using (user_id = auth.uid() or public.is_staff());
revoke insert, update, delete on public.staff_qualifications from anon, authenticated;

create or replace function public.has_qualification(p_q public.staff_qualification)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_staff() and exists (
    select 1 from public.staff_qualifications where user_id = auth.uid() and qualification = p_q);
$$;

-- ---------- Role management ----------
create or replace function public.set_user_role(p_user_id uuid, p_role public.app_role, p_reason text)
returns public.app_role language plpgsql security definer set search_path = public as $$
declare
  v_actor uuid := public.require_admin();
  v_current public.app_role;
  v_admins int;
begin
  if char_length(coalesce(trim(p_reason), '')) < 5 then
    perform public.admin_error('reason_required', 'Give a short reason (at least 5 characters).');
  end if;
  select role into v_current from public.profiles where id = p_user_id for update;
  if v_current is null then perform public.admin_error('not_found', 'User not found.'); end if;
  if v_current = p_role then perform public.admin_error('same_role', 'The user already has this role.'); end if;
  if p_user_id = v_actor and p_role <> 'admin' then
    perform public.admin_error('self_demotion', 'You cannot remove your own admin role. Ask another admin to do it.');
  end if;
  if v_current = 'admin' then
    -- Lock all admin rows so two concurrent demotions cannot both pass.
    perform 1 from public.profiles where role = 'admin' for update;
    select count(*) into v_admins from public.profiles where role = 'admin';
    if v_admins <= 1 then perform public.admin_error('last_admin', 'The platform must keep at least one admin.'); end if;
  end if;
  update public.profiles set role = p_role where id = p_user_id;
  -- Losing staff access removes qualifications too.
  if p_role = 'learner' then delete from public.staff_qualifications where user_id = p_user_id; end if;
  perform public.write_audit('role.change', 'user', p_user_id::text,
    jsonb_build_object('role', jsonb_build_array(v_current, p_role)), trim(p_reason), 'profiles');
  return p_role;
end $$;

create or replace function public.set_staff_qualification(
  p_user_id uuid, p_qualification public.staff_qualification, p_granted boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_actor uuid := public.require_admin();
begin
  if p_granted then
    if (select role from public.profiles where id = p_user_id) not in ('content_editor', 'reviewer', 'admin') then
      perform public.admin_error('not_staff', 'Give the user a staff role first.');
    end if;
    insert into public.staff_qualifications (user_id, qualification, note, granted_by)
    values (p_user_id, p_qualification, nullif(trim(p_note), ''), v_actor)
    on conflict (user_id, qualification) do update set note = excluded.note, granted_by = excluded.granted_by, granted_at = now();
  else
    delete from public.staff_qualifications where user_id = p_user_id and qualification = p_qualification;
  end if;
  perform public.write_audit(case when p_granted then 'qualification.grant' else 'qualification.revoke' end,
    'user', p_user_id::text, jsonb_build_object('qualification', p_qualification), p_note, 'staff_qualifications');
end $$;

-- Admin user list. auth.users is not readable by signed-in users, so emails
-- come through this admin-only function.
create or replace function public.admin_list_users(
  p_query text default null, p_role public.app_role default null, p_limit int default 50, p_offset int default 0)
returns table (
  id uuid, email text, display_name text, role public.app_role,
  qualifications public.staff_qualification[], created_at timestamptz, last_sign_in_at timestamptz, total_count bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_admin();
  return query
    select p.id, u.email::text, p.display_name, p.role,
           coalesce(array(select q.qualification from public.staff_qualifications q where q.user_id = p.id order by 1),
                    '{}'::public.staff_qualification[]),
           p.created_at, u.last_sign_in_at, count(*) over ()
    from public.profiles p join auth.users u on u.id = p.id
    where (p_role is null or p.role = p_role)
      and (p_query is null or p_query = ''
           or u.email ilike '%' || replace(replace(p_query, '%', '\%'), '_', '\_') || '%'
           or p.display_name ilike '%' || replace(replace(p_query, '%', '\%'), '_', '\_') || '%')
    order by (p.role <> 'learner') desc, p.created_at desc
    limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end $$;

-- First admin. Run once from the Supabase SQL editor (as the database owner);
-- it refuses to run once any admin exists and cannot be called from the app.
create or replace function public.bootstrap_first_admin(p_email text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if exists (select 1 from public.profiles where role = 'admin') then
    raise exception 'An admin already exists; use the admin area to change roles.';
  end if;
  select id into v_id from auth.users where lower(email) = lower(trim(p_email));
  if v_id is null then raise exception 'No user with that email has signed up yet.'; end if;
  update public.profiles set role = 'admin' where id = v_id;
  perform public.write_audit('role.bootstrap', 'user', v_id::text, jsonb_build_object('role', 'admin'), 'first admin', 'profiles');
  return v_id;
end $$;

-- ---------- Execute permissions ----------
revoke execute on function
  public.admin_begin_write(text), public.admin_end_write(),
  public.write_audit(text, text, text, jsonb, text, text), public.audit_content_change(),
  public.guard_content_write(), public.bootstrap_first_admin(text), public.entity_meta(text)
from public, anon, authenticated;
revoke execute on function public.bootstrap_first_admin(text) from service_role;

revoke execute on function
  public.set_user_role(uuid, public.app_role, text),
  public.set_staff_qualification(uuid, public.staff_qualification, boolean, text),
  public.admin_list_users(text, public.app_role, int, int),
  public.current_app_role(), public.can_review(), public.require_staff(), public.require_reviewer(),
  public.require_admin(), public.has_qualification(public.staff_qualification)
from public, anon;
-- Explicit, so the intent holds without Supabase's default privileges.
grant execute on function
  public.set_user_role(uuid, public.app_role, text),
  public.set_staff_qualification(uuid, public.staff_qualification, boolean, text),
  public.admin_list_users(text, public.app_role, int, int),
  public.current_app_role(), public.can_review(), public.require_staff(), public.require_reviewer(),
  public.require_admin(), public.has_qualification(public.staff_qualification)
to authenticated;
