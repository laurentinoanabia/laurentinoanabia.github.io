#!/usr/bin/env bash
# Sobe um Postgres temporário, aplica o stub do Supabase, as migrações e roda os testes de segurança.
# Uso: bash supabase/testes/rodar.sh   (precisa do PostgreSQL 15+ instalado; o ubuntu-latest do GitHub tem)
set -euo pipefail
aqui="$(cd "$(dirname "$0")" && pwd)"
bin="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)"
[ -n "$bin" ] || bin="$(dirname "$(command -v initdb)")"
tmp="$(mktemp -d)"
trap '"$bin/pg_ctl" -D "$tmp/dados" stop -m immediate >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT
if [ "$(id -u)" = 0 ]; then como="runuser -u postgres --"; chown postgres "$tmp"; else como=""; fi
$como "$bin/initdb" -D "$tmp/dados" -U postgres -A trust >/dev/null
$como "$bin/pg_ctl" -D "$tmp/dados" -o "-k $tmp -c listen_addresses=''" -l "$tmp/log" start -w >/dev/null
psql=(psql -h "$tmp" -U postgres -d postgres -q -v ON_ERROR_STOP=1)
"${psql[@]}" -f "$aqui/stub_supabase.sql"
for m in "$aqui"/../migrations/*.sql; do "${psql[@]}" -f "$m"; done
"${psql[@]}" -f "$aqui/rls.sql"
"${psql[@]}" -f "$aqui/dono.sql"
