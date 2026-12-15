#!/usr/bin/env bash
# Smoke de US-17 · Horari d'atenció: Sonido bloqueja el diumenge de 21:00 a 22:00, ho llegeix i torna
# a deixar l'horari com el tenia. Un client no hi té accés.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

SJAR=$(login sonido@example.com)
CJAR=$(login cliente@example.com)
BEFORE=$(curl -fsS -b "$SJAR" "$API_URL/seller/hours" | jq -c '.data.blocked')
expect "sense sessió → 401" "$(status "$API_URL/seller/hours")" 401
expect "un client → 403" "$(status -b "$CJAR" "$API_URL/seller/hours")" 403
expect "bloqueja el diumenge a les 21:00" "$(curl -fsS -b "$SJAR" -X PUT "$API_URL/seller/hours" \
  -H 'Content-Type: application/json' -d '{"blocked":[{"weekday":7,"hour":21}]}' | jq -c '.data.blocked')" '[{"weekday":7,"hour":21}]'
expect "es llegeix igual" "$(curl -fsS -b "$SJAR" "$API_URL/seller/hours" | jq -c '.data.blocked')" '[{"weekday":7,"hour":21}]'
expect "una hora que no existeix → 400" "$(status -b "$SJAR" -X PUT "$API_URL/seller/hours" \
  -H 'Content-Type: application/json' -d '{"blocked":[{"weekday":8,"hour":10}]}')" 400
expect "torna a l'horari d'abans" "$(curl -fsS -b "$SJAR" -X PUT "$API_URL/seller/hours" \
  -H 'Content-Type: application/json' -d "{\"blocked\":$BEFORE}" | jq -c '.data.blocked')" "$BEFORE"
