#!/usr/bin/env bash
# Roda todos os testes: banco (permissões e fluxo) e telas (demo no Chrome).
# Uso: bash testes/rodar.sh            (na raiz do repositório ou em qualquer pasta)
set -uo pipefail
cd "$(dirname "$0")"
[ -d node_modules ] || npm install --no-audit --no-fund >/dev/null
falhou=0
echo "== Banco"; b=$(node banco/permissoes.mjs 2>&1); cod=$?; echo "$b" | tail -1; echo "$b" | grep FALHOU; [ $cod -ne 0 ] && falhou=1
echo "== Demonstração"; DEMO=$(node demo/montar_demo.mjs "${DATA_REF:-}") || exit 1; echo "$DEMO"
for t in e2e/*.js; do
  [ "$(basename $t)" = "h.js" ] && continue
  saida=$(timeout 600 node "$t" "$DEMO" 2>&1 | grep -v "agent-proxy") ; cod=$?
  echo "$saida" | grep -E "^== |OK, " | tr '\n' ' '; echo
  echo "$saida" | grep -E "FALHOU|QUEBROU" && falhou=1
  [ $cod -ne 0 ] && falhou=1
done
[ $falhou -eq 0 ] && echo "TUDO OK" || { echo "HÁ FALHAS"; exit 1; }
