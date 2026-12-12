-- Proves d'integritat de l'horari d'atenció del venedor (018, US-17).
-- (El runner hi posa _helpers.sql al davant.)

SELECT pg_temp.assert('cap venedor dels seeds té hores bloquejades',
  NOT EXISTS (SELECT 1 FROM seller_blocked_hours));

INSERT INTO seller_blocked_hours (seller_id, weekday, hour) VALUES ('a0000000-0000-4000-8000-000000000001', 1, 8);

SELECT pg_temp.expect_error('una hora no es pot bloquejar dues vegades', '23505',
  $$INSERT INTO seller_blocked_hours (seller_id, weekday, hour) VALUES ('a0000000-0000-4000-8000-000000000001', 1, 8)$$);

SELECT pg_temp.expect_error('el dia de la setmana va de l''1 (dilluns) al 7 (diumenge)', '23514',
  $$INSERT INTO seller_blocked_hours (seller_id, weekday, hour) VALUES ('a0000000-0000-4000-8000-000000000001', 0, 8)$$);

SELECT pg_temp.expect_error('l''hora va de 0 a 23', '23514',
  $$INSERT INTO seller_blocked_hours (seller_id, weekday, hour) VALUES ('a0000000-0000-4000-8000-000000000001', 7, 24)$$);

SELECT pg_temp.expect_error('el venedor ha d''existir', '23503',
  $$INSERT INTO seller_blocked_hours (seller_id, weekday, hour) VALUES ('a0000000-0000-4000-8000-000000000999', 2, 8)$$);

ROLLBACK;
