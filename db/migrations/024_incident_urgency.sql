-- 024 · Nivell d'urgència de les incidències (US-23).
-- El panell d'incidències del responsable d'operacions les ordena per urgència: primer el material
-- danyat o que falta (la fiança del client queda retinguda), després el client absent i al final la
-- resta. Dins del mateix nivell, la més antiga primer.
-- Només depèn de la 015 (incidències, US-11): es pot aplicar en qualsevol ordre amb les altres del Sprint 3.

ALTER TABLE incidents
  ADD COLUMN IF NOT EXISTS urgency smallint GENERATED ALWAYS AS (
    CASE kind WHEN 'damaged' THEN 3 WHEN 'missing' THEN 3 WHEN 'customer_absent' THEN 2 ELSE 1 END
  ) STORED;

CREATE INDEX IF NOT EXISTS incidents_open_urgency_idx ON incidents (urgency DESC, created_at) WHERE status = 'open';
