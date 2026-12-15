#!/usr/bin/env bash
# Smoke de US-21 · Contactar el client: el rider dels seeds veu el telèfon del client del lliurament del
# 15/06; un altre rider no, i un client tampoc.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

RJAR=$(login rider@example.com)
R2JAR=$(login rider2@example.com)
CJAR=$(login cliente@example.com)
expect "el rider veu el telèfon del client" \
  "$(curl -fsS -b "$RJAR" "$API_URL/rider/services/$SONIDO_DELIVERY/contact" | jq -r '.data.phone')" '+34600111222'
expect "un altre rider → 404" "$(status -b "$R2JAR" "$API_URL/rider/services/$SONIDO_DELIVERY/contact")" 404
expect "un client → 403" "$(status -b "$CJAR" "$API_URL/rider/services/$SONIDO_DELIVERY/contact")" 403
