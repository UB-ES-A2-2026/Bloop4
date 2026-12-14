#!/usr/bin/env bash
# Smoke de US-25 · Fotos reals al catàleg: cada producte del catàleg porta la primera foto de la seva fitxa
# i l'última foto d'un producte publicat no es pot esborrar. No modifica cap dada (les dues regles es
# comproven amb peticions que l'API rebutja).
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

JAIMA=d0000000-0000-4000-8000-000000000014
SJAR=$(login sonido@example.com)
CATALOG=$(curl -fsS "$API_URL/products?pageSize=100")
expect "cap producte dels seeds sense foto al catàleg" \
  "$(jq '[.data[] | select((.id | startswith("d0000000-")) and .image == null)] | length' <<<"$CATALOG")" 0
expect "la foto de la jaima a la llista és la primera de la fitxa" \
  "$(jq -r --arg id "$JAIMA" '.data[] | select(.id == $id) | .image.path' <<<"$CATALOG")" \
  "$(curl -fsS "$API_URL/products/$JAIMA" | jq -r '.data.images[0].path')"
expect "la foto porta el text alternatiu" \
  "$(jq -r --arg id "$ALTAVOZ" '.data[] | select(.id == $id) | .image.altText | length > 0' <<<"$CATALOG")" true
PHOTO=$(curl -fsS -b "$SJAR" "$API_URL/seller/products/$ALTAVOZ" | jq -r '.data.images[0].id')
expect "l'última foto d'un producte publicat no es pot esborrar" \
  "$(curl -s -b "$SJAR" -X DELETE "$API_URL/seller/products/$ALTAVOZ/images/$PHOTO" | jq -r '.error.details.reason')" LAST_PHOTO
expect "la foto continua al producte" \
  "$(curl -fsS -b "$SJAR" "$API_URL/seller/products/$ALTAVOZ" | jq '.data.images | length')" 1
