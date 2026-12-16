-- 023 · Assignació de serveis pel responsable d'operacions (US-22).
-- Un administrador assigna un servei pendent a un rider, o el reassigna a un altre. Cada assignació
-- queda registrada (qui, a qui i quan) per poder-ne fer el seguiment. Les regles de sempre continuen
-- a la BD: un rider no pot tenir dos serveis que se solapin (EXCLUDE de la 012).
-- Només depèn del Sprint 1 i de la 009: es pot aplicar en qualsevol ordre amb les altres del Sprint 3.

CREATE TABLE IF NOT EXISTS service_assignments (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id        uuid NOT NULL REFERENCES deliveries (id) ON DELETE RESTRICT,
  rider_id           uuid NOT NULL REFERENCES riders (user_id) ON DELETE RESTRICT,
  previous_rider_id  uuid REFERENCES riders (user_id) ON DELETE RESTRICT,
  assigned_by        uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  assigned_at        timestamptz NOT NULL DEFAULT now(),
  -- Reassignar al mateix rider no és una reassignació.
  CHECK (previous_rider_id IS DISTINCT FROM rider_id)
);
CREATE INDEX IF NOT EXISTS service_assignments_delivery_idx ON service_assignments (delivery_id, assigned_at DESC);
