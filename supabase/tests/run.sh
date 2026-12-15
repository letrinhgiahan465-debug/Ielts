#!/usr/bin/env bash
# SQL tests (invites and roles)
# against a throwaway local Postgres database with every migration applied.
# Usage: PGHOST=/tmp/pg PGPORT=54329 bash supabase/tests/run.sh
# Never point this at a real Supabase project.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
DB=ielts_sql_test
PSQL="psql -X -q -v ON_ERROR_STOP=1 -U postgres"
$PSQL -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB"
$PSQL -d $DB -f "$HERE/support/supabase_stub.sql"
for f in "$HERE"/../migrations/*.sql; do $PSQL -d $DB -f "$f" >/dev/null; done
fail=0
for t in "$HERE"/*.test.sql; do
  if $PSQL -d $DB -f "$t" >/tmp/shino_sql_test.out 2>&1; then echo "PASS $(basename "$t")"; else echo "FAIL $(basename "$t")"; grep -m5 -E "ERROR|FAIL" /tmp/shino_sql_test.out; fail=1; fi
done
exit $fail
