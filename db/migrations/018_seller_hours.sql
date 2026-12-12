-- 018 · Horari d'atenció del venedor (US-17).
-- El venedor marca les hores de la setmana en què NO pot atendre lliuraments ni recollides. Cada
-- fila és una hora bloquejada d'un dia de la setmana (dilluns = 1 … diumenge = 7, ISO 8601) en hora
-- de Madrid. Una franja de lliurament o recollida de 2 h no es pot triar si algun venedor de la
-- cistella té bloquejada alguna de les seves hores (deliveryRepository, consulta de franges).
-- Només depèn del Sprint 1: es pot aplicar en qualsevol ordre amb les altres migracions del Sprint 3.

CREATE TABLE IF NOT EXISTS seller_blocked_hours (
  seller_id   uuid NOT NULL REFERENCES sellers (id) ON DELETE RESTRICT,
  weekday     smallint NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  hour        smallint NOT NULL CHECK (hour BETWEEN 0 AND 23),
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (seller_id, weekday, hour)
);
