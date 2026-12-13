#!/usr/bin/env bash
# Smoke de US-22 · Assignació de serveis: l'administrador veu els serveis i els repartidors d'un servei, i
# torna a assignar el lliurament de Mobiliario del 14/06 al rider que ja el té (no canvia res). Un rider no hi té accés.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

AJAR=$(login admin@example.com)
RJAR=$(login rider@example.com)
RIDER=b0000000-0000-4000-8000-000000000004
expect "un rider → 403" "$(status -b "$RJAR" "$API_URL/admin/services")" 403
expect "el lliurament del 14/06 surt a la llista amb el seu rider" \
  "$(curl -fsS -b "$AJAR" "$API_URL/admin/services" | jq -r --arg id "$TURIA_DELIVERY" '.data[] | select(.id == $id) | .rider.id')" "$RIDER"
expect "el seu rider surt com a assignat" \
  "$(curl -fsS -b "$AJAR" "$API_URL/admin/services/$TURIA_DELIVERY/riders" | jq -r --arg r "$RIDER" '.data.riders[] | select(.id == $r) | .current')" true
expect "assignar-lo al mateix rider" \
  "$(curl -fsS -b "$AJAR" -X PUT "$API_URL/admin/services/$TURIA_DELIVERY/rider" -H 'Content-Type: application/json' \
    -d "{\"riderId\":\"$RIDER\"}" | jq -r '.data.rider.id')" "$RIDER"
expect "sense riderId → 400" "$(status -b "$AJAR" -X PUT "$API_URL/admin/services/$TURIA_DELIVERY/rider" \
  -H 'Content-Type: application/json' -d '{}')" 400
