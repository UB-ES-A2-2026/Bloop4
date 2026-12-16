#!/usr/bin/env bash
# Smoke de US-23 · Panell d'incidències: l'administrador rep les incidències obertes ordenades per urgència
# (de més a menys). Un client no hi té accés.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

AJAR=$(login admin@example.com)
CJAR=$(login cliente@example.com)
expect "un client → 403" "$(status -b "$CJAR" "$API_URL/admin/incident-panel")" 403
expect "l'administrador hi té accés" "$(status -b "$AJAR" "$API_URL/admin/incident-panel")" 200
expect "ordenades per urgència" "$(curl -fsS -b "$AJAR" "$API_URL/admin/incident-panel" \
  | jq '[.data[].urgency | {"high":3,"medium":2,"low":1}[.]] as $u | $u == ($u | sort | reverse)')" true
