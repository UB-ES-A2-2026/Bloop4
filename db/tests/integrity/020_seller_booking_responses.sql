-- Proves d'integritat de la resposta del venedor a una reserva (020, US-19).
-- (El runner hi posa _helpers.sql al davant.)

SELECT pg_temp.expect_error('cancel·lar necessita el motiu', '23514',
  $$INSERT INTO seller_booking_responses (event_id, seller_id, decision, responded_by)
    VALUES ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'rejected', 'b0000000-0000-4000-8000-000000000002')$$);

SELECT pg_temp.expect_error('acceptar no porta motiu', '23514',
  $$INSERT INTO seller_booking_responses (event_id, seller_id, decision, reason, responded_by)
    VALUES ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'accepted', 'motiu', 'b0000000-0000-4000-8000-000000000002')$$);

SELECT pg_temp.expect_error('només es pot acceptar o cancel·lar', '23514',
  $$INSERT INTO seller_booking_responses (event_id, seller_id, decision, responded_by)
    VALUES ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'maybe', 'b0000000-0000-4000-8000-000000000002')$$);

INSERT INTO seller_booking_responses (event_id, seller_id, decision, responded_by)
VALUES ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'accepted', 'b0000000-0000-4000-8000-000000000002');

SELECT pg_temp.expect_error('una sola resposta per venedor i reserva', '23505',
  $$INSERT INTO seller_booking_responses (event_id, seller_id, decision, reason, responded_by)
    VALUES ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'rejected', 'Ja no', 'b0000000-0000-4000-8000-000000000002')$$);

ROLLBACK;
