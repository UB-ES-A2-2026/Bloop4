#!/usr/bin/env bash
# Smoke de US-24 · Alta de repartidors: l'administrador veu els repartidors, rep «Falta información
# obligatoria» si falta un camp i dona d'alta el compte candidato@example.com (seeds) amb la seva fitxa.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

AJAR=$(login admin@example.com)
CJAR=$(login cliente@example.com)
expect "un client → 403" "$(status -b "$CJAR" "$API_URL/admin/riders")" 403
expect "els riders dels seeds amb la fitxa" \
  "$(curl -fsS -b "$AJAR" "$API_URL/admin/riders" | jq -r '[.data[] | select(.email == "rider@example.com")][0].drivingLicense')" B
expect "falta informació obligatòria → 400" "$(curl -s -b "$AJAR" -X POST "$API_URL/admin/riders/onboarding" \
  -H 'Content-Type: application/json' -d '{"fullName":"Carlos Candidato"}' | jq -r '.error.message')" 'Falta información obligatoria'
expect "dona d'alta el repartidor" "$(status -b "$AJAR" -X POST "$API_URL/admin/riders/onboarding" -H 'Content-Type: application/json' \
  -d '{"fullName":"Carlos Candidato","email":"candidato@example.com","nationalId":"87654321X","drivingLicense":"B","address":"Calle Mayor 1, Valencia","weeklyHours":30,"vehicleType":"car"}')" 201
expect "ja és repartidor → 409" "$(status -b "$AJAR" -X POST "$API_URL/admin/riders/onboarding" -H 'Content-Type: application/json' \
  -d '{"fullName":"Carlos Candidato","email":"candidato@example.com","nationalId":"Y0000000Z","drivingLicense":"B","address":"Calle Mayor 1","weeklyHours":30,"vehicleType":"car"}')" 409
