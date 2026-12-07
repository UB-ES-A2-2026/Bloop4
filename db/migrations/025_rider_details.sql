-- 025 · Fitxa del repartidor (US-24).
-- El responsable d'operacions dona d'alta els repartidors des del panell: a més del rol i del vehicle
-- (012, US-14), en desa la fitxa amb les dades de la contractació. Són dades personals: només les
-- veuen els administradors.
-- Només depèn de la 009 (riders): es pot aplicar en qualsevol ordre amb les altres del Sprint 3.

CREATE TABLE IF NOT EXISTS rider_details (
  user_id          uuid PRIMARY KEY REFERENCES riders (user_id) ON DELETE RESTRICT,
  -- Ordre alfabètic en castellà, com users.full_name (#242): el llistat ordena per tots dos noms.
  full_name        text COLLATE "es-x-icu" NOT NULL CHECK (btrim(full_name) <> '' AND char_length(full_name) <= 120),
  -- DNI (8 xifres i lletra) o NIE (X, Y o Z, 7 xifres i lletra), en majúscules.
  national_id      text NOT NULL UNIQUE CHECK (national_id ~ '^([0-9]{8}|[XYZ][0-9]{7})[A-Z]$'),
  driving_license  text NOT NULL CHECK (driving_license IN ('AM', 'A1', 'A2', 'A', 'B', 'C1', 'C', 'D')),
  address          text NOT NULL CHECK (btrim(address) <> '' AND char_length(address) <= 200),
  weekly_hours     smallint NOT NULL CHECK (weekly_hours BETWEEN 1 AND 60),
  comments         text CHECK (btrim(comments) <> '' AND char_length(comments) <= 1000),
  created_by       uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  created_at       timestamptz NOT NULL DEFAULT now()
);
