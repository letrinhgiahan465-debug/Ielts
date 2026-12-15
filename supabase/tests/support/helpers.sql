-- Test helpers (loaded by each *.test.sql inside a transaction that is rolled back).
create or replace function pg_temp.login(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_id::text, ''), true);
  perform set_config('role', case when p_id is null then 'postgres' else 'authenticated' end, true);
end $$;

-- Runs p_sql and checks it fails with the given admin/engine error code
-- (DETAIL) or SQLSTATE.
create or replace function pg_temp.expect_error(p_label text, p_sql text, p_code text) returns void language plpgsql as $$
declare v_detail text; v_state text; v_msg text;
begin
  begin
    execute p_sql;
  exception when others then
    get stacked diagnostics v_detail = pg_exception_detail, v_state = returned_sqlstate, v_msg = message_text;
    if coalesce(v_detail, '') = p_code or v_state = p_code then
      raise notice 'ok - %', p_label; return;
    end if;
    raise exception 'FAIL %: expected %, got % / % (%)', p_label, p_code, v_state, v_detail, v_msg;
  end;
  raise exception 'FAIL %: expected error %, but it succeeded', p_label, p_code;
end $$;

create or replace function pg_temp.ok(p_label text, p_cond boolean) returns void language plpgsql as $$
begin
  if p_cond is distinct from true then raise exception 'FAIL %', p_label; end if;
  raise notice 'ok - %', p_label;
end $$;
