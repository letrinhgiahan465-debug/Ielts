\set QUIET on
begin;
\ir support/helpers.sql
create temp table codes (k text primary key, v text);
grant all on codes to authenticated, supabase_auth_admin;

-- Bootstrap invite works only from the SQL editor and only before an admin exists.
select pg_temp.login(null);
insert into codes select 'boot', create_bootstrap_invite();
select pg_temp.ok('bootstrap code is formatted', (select v ~ '^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$' from codes where k = 'boot'));

-- Sign-up through Supabase Auth needs a valid code.
set local role supabase_auth_admin;
select pg_temp.expect_error('sign-up without code is refused',
  $$insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000a1', 'x@test', '{}')$$, 'invite_required');
select pg_temp.expect_error('sign-up with a wrong code is refused',
  $$insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000a1', 'x@test', '{"invite_code": "AAAA-BBBB-CCCC"}')$$, 'invite_required');
insert into auth.users (id, email, raw_user_meta_data)
  select '00000000-0000-0000-0000-00000000000a', 'admin@test', jsonb_build_object('invite_code', lower(v)) from codes where k = 'boot';
reset role;
select pg_temp.ok('code is not kept in metadata',
  (select not (raw_user_meta_data ? 'invite_code') and raw_user_meta_data ? 'invite_id' from auth.users where email = 'admin@test'));
select pg_temp.ok('redemption recorded', (select count(*) from invite_redemptions) = 1);
set local role supabase_auth_admin;
select pg_temp.expect_error('single-use code cannot be reused',
  format($$insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000a2', 'y@test', '{"invite_code": "%s"}')$$, (select v from codes where k = 'boot')), 'invite_required');
reset role;

update profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.expect_error('bootstrap refuses once an admin exists', $$select create_bootstrap_invite()$$, 'P0001');

-- Admin creates and revokes invites.
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
insert into codes select 'class', create_invite('Lớp tối thứ Ba', 2, now() + interval '7 days');
select pg_temp.ok('valid code reported valid', invite_code_is_valid((select v from codes where k = 'class')));
select pg_temp.ok('only a hash is stored',
  not exists (select 1 from invite_codes where code_hash like '%' || replace((select v from codes where k = 'class'), '-', '') || '%'));
select pg_temp.login(null);
set local role supabase_auth_admin;
insert into auth.users (id, email, raw_user_meta_data)
  select '00000000-0000-0000-0000-0000000000b1', 'student@test', jsonb_build_object('invite_code', v) from codes where k = 'class';
reset role;
select pg_temp.ok('new user is a learner', (select role = 'learner' from profiles where id = '00000000-0000-0000-0000-0000000000b1'));
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select revoke_invite((select id from invite_codes where label = 'Lớp tối thứ Ba'));
select pg_temp.ok('revoked code is invalid', not invite_code_is_valid((select v from codes where k = 'class')));

select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select pg_temp.expect_error('learners cannot create invites', $$select create_invite('x')$$, 'forbidden');
select pg_temp.ok('learners cannot list invites', (select count(*) from invite_codes) = 0);
select pg_temp.expect_error('learners cannot mint a bootstrap invite', $$select create_bootstrap_invite()$$, '42501');

-- Database owner (seeds, tests) is not blocked.
select pg_temp.login(null);
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000c1', 'seed@test');
select pg_temp.ok('seed users are allowed', exists (select 1 from auth.users where email = 'seed@test'));
rollback;
