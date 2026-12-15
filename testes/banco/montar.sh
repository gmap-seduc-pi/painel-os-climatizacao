#!/usr/bin/env bash
# Sobe um PostgreSQL 16 descartável e aplica o stub do Supabase + todas as migrações.
# Uso: bash testes/banco/montar.sh   (porta 5499, dados em /tmp/pgteste)
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"
PGBIN=/usr/lib/postgresql/16/bin; D=/tmp/pgteste; PORTA=${PORTA:-5499}
COMO=""; [ "$(id -u)" = "0" ] && COMO="runuser -u postgres --"   # o PostgreSQL não roda como root
$COMO $PGBIN/pg_ctl -D $D stop -m immediate >/dev/null 2>&1 || true
rm -rf $D && $COMO $PGBIN/initdb -D $D -U postgres -A trust >/dev/null
$COMO $PGBIN/pg_ctl -D $D -o "-p $PORTA -k /tmp" -l /tmp/pgteste.log start >/dev/null
P="psql -h /tmp -p $PORTA -U postgres -q -v ON_ERROR_STOP=1"
$P -c "create database painel" >/dev/null
$P -d painel -f "$RAIZ/testes/banco/supabase_stub.sql" >/dev/null
for f in "$RAIZ"/supabase/migrations/*.sql; do
  $P -d painel -f "$f" >/dev/null 2>/tmp/mig.err || { echo "ERRO em $(basename $f):"; cat /tmp/mig.err; exit 1; }
done
echo "banco pronto: $(ls "$RAIZ"/supabase/migrations/*.sql | wc -l) migrações aplicadas (porta $PORTA)"
