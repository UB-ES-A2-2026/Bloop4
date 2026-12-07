-- Proves d'integritat dels dies tancats del venedor (019, US-18).
-- (El runner hi posa _helpers.sql al davant.)

SELECT pg_temp.assert('Mobiliario té tancat el dia de Nadal del 2030 als seeds',
  EXISTS (SELECT 1 FROM seller_closed_days WHERE seller_id = 'a0000000-0000-4000-8000-000000000002' AND day = '2030-12-25'));

SELECT pg_temp.expect_error('un dia no es pot tancar dues vegades', '23505',
  $$INSERT INTO seller_closed_days (seller_id, day) VALUES ('a0000000-0000-4000-8000-000000000002', '2030-12-25')$$);

SELECT pg_temp.expect_error('el venedor ha d''existir', '23503',
  $$INSERT INTO seller_closed_days (seller_id, day) VALUES ('a0000000-0000-4000-8000-000000000999', '2030-12-26')$$);

ROLLBACK;
