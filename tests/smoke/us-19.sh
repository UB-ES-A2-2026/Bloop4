#!/usr/bin/env bash
# Smoke de US-19 · Reserves del venedor: Sonido veu la reserva confirmada del 15/06/2030 amb només el seu
# material i l'accepta; cancel·lar sense motiu no es pot, i un client no hi té accés.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

SJAR=$(login sonido@example.com)
CJAR=$(login cliente@example.com)
expect "un client → 403" "$(status -b "$CJAR" "$API_URL/seller/bookings")" 403
expect "Sonido veu la reserva del 15/06" \
  "$(curl -fsS -b "$SJAR" "$API_URL/seller/bookings" | jq --arg id "$SEEDED" '[.data[] | select(.id == $id)] | length')" 1
expect "només el seu material" \
  "$(curl -fsS -b "$SJAR" "$API_URL/seller/bookings/$SEEDED" | jq -r '[.data.items[].name] | join(",")')" 'Altavoz activo 12" 1300 W'
expect "cancel·lar sense motiu → 400" "$(status -b "$SJAR" -X POST "$API_URL/seller/bookings/$IN_TRANSIT/reject" \
  -H 'Content-Type: application/json' -d '{"reason":""}')" 400
expect "Sonido accepta la reserva" \
  "$(curl -fsS -b "$SJAR" -X POST "$API_URL/seller/bookings/$SEEDED/accept" | jq -r '.data.response.decision')" accepted
expect "dues vegades → 409" "$(status -b "$SJAR" -X POST "$API_URL/seller/bookings/$SEEDED/accept")" 409
