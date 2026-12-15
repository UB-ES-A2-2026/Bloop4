#!/usr/bin/env bash
# Smoke de US-20 · Perfil públic de l'empresa: el perfil de Sonido, sense sessió, porta la valoració mitjana
# dels seus productes (l'altaveu té valoracions als seeds) i la fitxa del producte enllaça l'empresa.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

SONIDO=a0000000-0000-4000-8000-000000000001
SELLER=$(curl -fsS "$API_URL/products/$ALTAVOZ" | jq -r '.data.seller.id')
expect "la fitxa de l'altaveu porta l'empresa" "$SELLER" "$SONIDO"
expect "perfil públic sense sessió" "$(curl -fsS "$API_URL/sellers/$SONIDO" | jq -r '.data.legalName')" 'Sonido Levante S.L.'
expect "té valoració mitjana" "$(curl -fsS "$API_URL/sellers/$SONIDO" | jq '.data.rating.count >= 2 and (.data.rating.average | tonumber) > 0')" true
expect "una empresa que no existeix → 404" "$(status "$API_URL/sellers/a0000000-0000-4000-8000-000000000999")" 404
