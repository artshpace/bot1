#!/usr/bin/env bash
# Applies all migrations + seed to a throwaway PostgreSQL database with
# Supabase stubs and runs the SQL security tests.
# Usage: TEST_DATABASE_ADMIN_URL=postgres://postgres@localhost:5432/postgres npm run test:db
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ADMIN_URL="${TEST_DATABASE_ADMIN_URL:-postgres:///postgres}"
DB_NAME="shortdrama_test_$$"
PSQL=(psql -X -q -v ON_ERROR_STOP=1)

cleanup() { "${PSQL[@]}" "$ADMIN_URL" -c "drop database if exists $DB_NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT

"${PSQL[@]}" "$ADMIN_URL" -c "create database $DB_NAME" >/dev/null
DB_URL="$(echo "$ADMIN_URL" | sed -E "s#/[^/?]*(\?|$)#/$DB_NAME\1#")"

"${PSQL[@]}" "$DB_URL" -f "$ROOT/supabase/tests/00_supabase_stubs.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "→ migration $(basename "$f")"
  "${PSQL[@]}" "$DB_URL" -f "$f"
done
echo "→ seed.sql"
"${PSQL[@]}" "$DB_URL" -f "$ROOT/supabase/seed.sql"
"${PSQL[@]}" "$DB_URL" -f "$ROOT/supabase/seed.sql"   # seed must be idempotent

for f in "$ROOT"/supabase/tests/[1-9]*.test.sql; do
  echo "→ tests $(basename "$f")"
  "${PSQL[@]}" "$DB_URL" -o /dev/null -f "$f" 2>&1 | sed -E 's/^psql:[^ ]+ NOTICE:  //'
done
