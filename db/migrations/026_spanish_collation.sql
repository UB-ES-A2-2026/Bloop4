-- 026 · Ordre alfabètic en castellà per als noms que veu l'usuari (#242).
-- La imatge postgres:16-alpine (desenvolupament i producció) crea la BD amb en_US.utf8, que a musl
-- ordena per bytes: totes les majúscules davant de les minúscules i les lletres amb accent i la «ñ»
-- al final («Mesa > Máquina > Zeta > altavoz > Árbol > Ñandú»). Amb la intercalació ICU castellana
-- les columnes ordenen igual a qualsevol sistema: «altavoz > Árbol > Máquina > Mesa > Ñandú > Zeta».
-- Es canvia a la columna (no a cada consulta): així ho segueixen totes les consultes, també les
-- futures, i també a la BD de producció que ja existeix. No reescriu les taules: només es tornen a
-- crear els índexs que fan servir aquestes columnes (els de la cerca del catàleg, 002).
-- La cerca (full-text i trigrames sobre search_normalize) no depèn de la intercalació.

ALTER TABLE products   ALTER COLUMN name       TYPE text COLLATE "es-x-icu";
ALTER TABLE categories ALTER COLUMN name       TYPE text COLLATE "es-x-icu";
ALTER TABLE sellers    ALTER COLUMN legal_name TYPE text COLLATE "es-x-icu";
ALTER TABLE users      ALTER COLUMN full_name  TYPE text COLLATE "es-x-icu";

-- Fitxa del repartidor (025, US-24): si ja hi és. La 025 ja la crea amb aquesta intercalació, així que
-- el resultat és el mateix arribi abans o després que aquesta migració.
DO $$
BEGIN
  IF to_regclass('public.rider_details') IS NOT NULL THEN
    ALTER TABLE rider_details ALTER COLUMN full_name TYPE text COLLATE "es-x-icu";
  END IF;
END $$;
