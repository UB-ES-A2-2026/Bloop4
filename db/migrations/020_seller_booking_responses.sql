-- 020 · Resposta del venedor a una reserva nova (US-19).
-- Quan una reserva es confirma, cada venedor amb material a la reserva en rep un avís dins de
-- l'aplicació i la revisa: l'accepta quan té el material preparat o la cancel·la explicant-ne el
-- motiu (que es fa saber al client). Una resposta per venedor i reserva, i no es pot canviar.
-- Només depèn del Sprint 1 i de la 009: es pot aplicar en qualsevol ordre amb les altres del Sprint 3.

CREATE TABLE IF NOT EXISTS seller_booking_responses (
  event_id      uuid NOT NULL REFERENCES events (id) ON DELETE RESTRICT,
  seller_id     uuid NOT NULL REFERENCES sellers (id) ON DELETE RESTRICT,
  decision      text NOT NULL CHECK (decision IN ('accepted', 'rejected')),
  reason        text CHECK (btrim(reason) <> '' AND char_length(reason) <= 1000),
  responded_by  uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  responded_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, seller_id),
  -- Cancel·lar necessita el motiu; acceptar, no.
  CHECK ((decision = 'rejected') = (reason IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS seller_booking_responses_seller_idx ON seller_booking_responses (seller_id, responded_at DESC);
