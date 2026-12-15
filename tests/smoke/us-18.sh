#!/usr/bin/env bash
# Smoke de US-18 · Dies tancats: Mobiliario té tancat el Nadal del 2030 (seeds) i les cadires no es
# poden reservar aquell dia; Sonido tanca un dia, l'altaveu deixa d'estar disponible i el torna a obrir.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

SILLA=d0000000-0000-4000-8000-000000000009
MJAR=$(login mobiliario@example.com)
SJAR=$(login sonido@example.com)
expect "Mobiliario té tancat el 25/12/2030" \
  "$(curl -fsS -b "$MJAR" "$API_URL/seller/closed-days" | jq '[.data.days[] | select(. == "2030-12-25")] | length')" 1
expect "les cadires no estan disponibles per Nadal" "$(curl -fsS \
  "$API_URL/products/$SILLA/availability?from=2030-12-25T10:00:00%2B01:00&to=2030-12-25T20:00:00%2B01:00" | jq '.data.availableUnits')" 0
expect "el calendari de les cadires marca el 25/12" \
  "$(curl -fsS "$API_URL/products/$SILLA/availability/calendar?month=2030-12" | jq '[.data.unavailableDays[] | select(. == "2030-12-25")] | length')" 1
BEFORE=$(curl -fsS -b "$SJAR" "$API_URL/seller/closed-days" | jq -c '.data.days')
expect "Sonido tanca el 15/01/2031" "$(curl -fsS -b "$SJAR" -X PUT "$API_URL/seller/closed-days" \
  -H 'Content-Type: application/json' -d '{"days":["2031-01-15"]}' | jq -c '.data.days')" '["2031-01-15"]'
expect "l'altaveu no està disponible aquell dia" "$(curl -fsS \
  "$API_URL/products/$ALTAVOZ/availability?from=2031-01-15T10:00:00%2B01:00&to=2031-01-15T20:00:00%2B01:00" | jq '.data.availableUnits')" 0
expect "una data que no existeix → 400" "$(status -b "$SJAR" -X PUT "$API_URL/seller/closed-days" \
  -H 'Content-Type: application/json' -d '{"days":["2031-02-30"]}')" 400
expect "torna als dies d'abans" "$(curl -fsS -b "$SJAR" -X PUT "$API_URL/seller/closed-days" \
  -H 'Content-Type: application/json' -d "{\"days\":$BEFORE}" | jq -c '.data.days')" "$BEFORE"
