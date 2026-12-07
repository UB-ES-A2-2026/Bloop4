-- Proves d'integritat de la fitxa del repartidor (025, US-24).
-- (El runner hi posa _helpers.sql al davant.)

SELECT pg_temp.assert('els dos riders dels seeds tenen fitxa i hi ha un compte per donar d''alta',
  (SELECT count(*) FROM rider_details) = 2
  AND EXISTS (SELECT 1 FROM users WHERE email = 'candidato@example.com' AND status = 'active')
  AND NOT EXISTS (SELECT 1 FROM riders WHERE user_id = 'b0000000-0000-4000-8000-000000000024'));

SELECT pg_temp.expect_error('només els riders tenen fitxa', '23503',
  $$INSERT INTO rider_details (user_id, full_name, national_id, driving_license, address, weekly_hours, created_by)
    VALUES ('b0000000-0000-4000-8000-000000000024', 'Carlos', '87654321X', 'B', 'Calle 1', 20, 'b0000000-0000-4000-8000-000000000005')$$);

SELECT pg_temp.expect_error('el DNI o NIE no es pot repetir', '23505',
  $$UPDATE rider_details SET national_id = '12345678Z' WHERE user_id = 'b0000000-0000-4000-8000-000000000006'$$);

SELECT pg_temp.expect_error('DNI amb 8 xifres i lletra o NIE amb X, Y o Z', '23514',
  $$UPDATE rider_details SET national_id = '1234567Z' WHERE user_id = 'b0000000-0000-4000-8000-000000000006'$$);

SELECT pg_temp.expect_error('carnet de conduir conegut', '23514',
  $$UPDATE rider_details SET driving_license = 'Z' WHERE user_id = 'b0000000-0000-4000-8000-000000000006'$$);

SELECT pg_temp.expect_error('la jornada és d''1 a 60 hores', '23514',
  $$UPDATE rider_details SET weekly_hours = 61 WHERE user_id = 'b0000000-0000-4000-8000-000000000006'$$);

ROLLBACK;
