-- =====================================================================
-- Admin CMS (4/4): invite-only sign-up.
-- Owner: admin CMS thread.
--
-- The app is invite-only. Admins create invite codes; the registration form
-- sends the code as user metadata (supabase.auth.signUp({ options: { data:
-- { invite_code } } })), and a trigger on auth.users refuses any sign-up
-- without a valid code, so the rule holds even if someone calls the Auth API
-- directly. Users invited from the Supabase dashboard (invited_at set) are
-- exempt. Only a SHA-256 hash of each code is stored; the plain code is
-- shown once, to the admin who creates it.
-- =====================================================================

create table public.invite_codes (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique check (code_hash ~ '^[0-9a-f]{64}$'),
  code_hint text not null,                 -- last 3 characters, to tell codes apart in the list
  label text not null check (char_length(label) between 1 and 120),
  max_uses int not null default 1 check (max_uses between 1 and 500),
  use_count int not null default 0 check (use_count >= 0),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  check (use_count <= max_uses)
);
alter table public.invite_codes enable row level security;
create policy invite_codes_admin_read on public.invite_codes for select to authenticated using (public.is_admin());
revoke insert, update, delete on public.invite_codes from anon, authenticated;

create table public.invite_redemptions (
  invite_id uuid not null references public.invite_codes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  primary key (invite_id, user_id)
);
alter table public.invite_redemptions enable row level security;
create policy invite_redemptions_admin_read on public.invite_redemptions for select to authenticated using (public.is_admin());
revoke insert, update, delete on public.invite_redemptions from anon, authenticated;

create or replace function public.normalize_invite_code(p_code text)
returns text language sql immutable as $$
  select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

-- Built-in sha256() (PostgreSQL 11+), so no dependency on where pgcrypto is installed.
create or replace function public.hash_invite_code(p_code text)
returns text language sql immutable as $$
  select encode(sha256(convert_to(public.normalize_invite_code(p_code), 'UTF8')), 'hex');
$$;

-- Random code from gen_random_uuid() (core PostgreSQL 13+, cryptographically random).
create or replace function public.new_invite_code()
returns text language plpgsql volatile as $$
declare
  -- 12 characters from an alphabet without look-alikes (no 0/O, 1/I/L): about 59 bits.
  v_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_bytes bytea := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid());
  v_code text := '';
  i int;
begin
  for i in 0..11 loop
    -- Skip the UUID version/variant bytes (6 and 8 of each UUID).
    v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, (array[0,1,2,3,4,5,7,9,10,11,12,13])[i + 1] + case when i >= 6 then 16 else 0 end) % char_length(v_alphabet)) + 1, 1);
  end loop;
  return v_code;
end $$;

create or replace function public.format_invite_code(p_code text)
returns text language sql immutable as $$
  select substr(p_code, 1, 4) || '-' || substr(p_code, 5, 4) || '-' || substr(p_code, 9, 4);
$$;

-- Creates a code and returns it in plain text exactly once.
create or replace function public.create_invite(p_label text, p_max_uses int default 1, p_expires_at timestamptz default null)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_actor uuid := public.require_admin();
  v_code text := public.new_invite_code();
begin
  if char_length(coalesce(trim(p_label), '')) = 0 then
    perform public.admin_error('invalid_data', 'Give the invite a label, e.g. who it is for.');
  end if;
  if p_expires_at is not null and p_expires_at <= now() then
    perform public.admin_error('invalid_data', 'The expiry date must be in the future.');
  end if;
  insert into public.invite_codes (code_hash, code_hint, label, max_uses, expires_at, created_by)
  values (public.hash_invite_code(v_code), right(v_code, 3), trim(p_label), coalesce(p_max_uses, 1), p_expires_at, v_actor);
  perform public.write_audit('invite.create', 'invite', right(v_code, 3),
    jsonb_build_object('label', trim(p_label), 'max_uses', p_max_uses, 'expires_at', p_expires_at), null, 'invite_codes');
  return public.format_invite_code(v_code);
end $$;

-- First invite, before any admin exists. Run once in the Supabase SQL editor;
-- app users cannot call it.
create or replace function public.create_bootstrap_invite()
returns text language plpgsql security definer set search_path = public as $$
declare v_code text := public.new_invite_code();
begin
  if exists (select 1 from public.profiles where role = 'admin') then
    raise exception 'An admin already exists; create invites in the admin area.';
  end if;
  insert into public.invite_codes (code_hash, code_hint, label, max_uses, expires_at)
  values (public.hash_invite_code(v_code), right(v_code, 3), 'Bootstrap (first admin)', 1, now() + interval '1 day');
  return public.format_invite_code(v_code);
end $$;

create or replace function public.revoke_invite(p_invite_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  update public.invite_codes set revoked_at = now() where id = p_invite_id and revoked_at is null;
  if not found then perform public.admin_error('not_found', 'Invite not found or already revoked.'); end if;
  perform public.write_audit('invite.revoke', 'invite', p_invite_id::text, null, null, 'invite_codes');
end $$;

-- Lets the registration form show "invalid code" before calling sign-up.
-- Reveals only true/false; codes carry ~60 bits so guessing is impractical,
-- and Supabase Auth rate limits still apply to the sign-up itself.
create or replace function public.invite_code_is_valid(p_code text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.invite_codes
    where code_hash = public.hash_invite_code(p_code)
      and revoked_at is null and use_count < max_uses and (expires_at is null or expires_at > now()));
$$;

-- Security definer: checks and consumes a code, returns the invite id.
create or replace function public.consume_invite(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_invite public.invite_codes;
begin
  select * into v_invite from public.invite_codes where code_hash = public.hash_invite_code(p_code) for update;
  if v_invite.id is null or v_invite.revoked_at is not null or v_invite.use_count >= v_invite.max_uses
     or (v_invite.expires_at is not null and v_invite.expires_at <= now()) then
    raise exception 'A valid invite code is required to sign up.' using errcode = 'P0001', detail = 'invite_required';
  end if;
  update public.invite_codes set use_count = use_count + 1 where id = v_invite.id;
  return v_invite.id;
end $$;

-- Security invoker on purpose: current_user must be the role doing the
-- insert. Only sign-ups through Supabase Auth (role supabase_auth_admin)
-- need a code; migrations, seeds and tests run as the database owner.
create or replace function public.enforce_invite_on_signup()
returns trigger language plpgsql as $$
begin
  if current_user <> 'supabase_auth_admin' then return new; end if;
  -- Invited by an admin from the Supabase dashboard.
  if (to_jsonb(new) ->> 'invited_at') is not null then return new; end if;
  -- Never keep the code in the user's metadata.
  new.raw_user_meta_data := (coalesce(new.raw_user_meta_data, '{}'::jsonb) - 'invite_code')
    || jsonb_build_object('invite_id', public.consume_invite(new.raw_user_meta_data ->> 'invite_code'));
  return new;
end $$;

create trigger enforce_invite_on_signup before insert on auth.users
  for each row execute function public.enforce_invite_on_signup();

create or replace function public.record_invite_redemption()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.raw_user_meta_data ? 'invite_id' then
    insert into public.invite_redemptions (invite_id, user_id)
    values ((new.raw_user_meta_data ->> 'invite_id')::uuid, new.id) on conflict do nothing;
  end if;
  return null;
end $$;

create trigger record_invite_redemption after insert on auth.users
  for each row execute function public.record_invite_redemption();

grant usage on schema public to supabase_auth_admin;
revoke execute on function public.consume_invite(text) from public, anon, authenticated, service_role;
grant execute on function public.consume_invite(text) to supabase_auth_admin;
revoke execute on function
  public.record_invite_redemption(), public.hash_invite_code(text),
  public.new_invite_code(), public.create_bootstrap_invite()
from public, anon, authenticated;
revoke execute on function public.create_bootstrap_invite() from service_role;
revoke execute on function public.create_invite(text, int, timestamptz), public.revoke_invite(uuid) from public, anon;
-- Explicit, so the intent holds without Supabase's default privileges.
grant execute on function public.create_invite(text, int, timestamptz), public.revoke_invite(uuid) to authenticated;
grant execute on function public.invite_code_is_valid(text) to anon, authenticated;
