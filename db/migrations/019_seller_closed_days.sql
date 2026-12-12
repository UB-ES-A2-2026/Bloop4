-- 019 · Dies tancats del venedor (US-18).
-- Festius, vacances o qualsevol dia en què el venedor no treballa. Un dia tancat (hora de Madrid)
-- fa que cap unitat dels seus productes estigui disponible per a un lloguer que el toqui
-- (availabilityRepository: disponibilitat i calendari del producte).
-- Només depèn del Sprint 1: es pot aplicar en qualsevol ordre amb les altres migracions del Sprint 3.

CREATE TABLE IF NOT EXISTS seller_closed_days (
  seller_id   uuid NOT NULL REFERENCES sellers (id) ON DELETE RESTRICT,
  day         date NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (seller_id, day)
);
