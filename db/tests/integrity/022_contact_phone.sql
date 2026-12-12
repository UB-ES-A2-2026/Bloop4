-- Proves d'integritat del telèfon de contacte del lliurament (022, US-21).
-- (El runner hi posa _helpers.sql al davant.)

SELECT pg_temp.assert('les adreces dels seeds tenen telèfon de contacte',
  (SELECT count(*) FROM addresses WHERE contact_phone IS NOT NULL) = 2);

SELECT pg_temp.expect_error('el telèfon no porta espais', '23514',
  $$UPDATE addresses SET contact_phone = '600 111 222' WHERE id = 'a1000000-0000-4000-8000-000000000001'$$);

SELECT pg_temp.expect_error('com a mínim 9 xifres', '23514',
  $$UPDATE addresses SET contact_phone = '60011122' WHERE id = 'a1000000-0000-4000-8000-000000000001'$$);

SELECT pg_temp.expect_error('com a molt 15 xifres', '23514',
  $$UPDATE addresses SET contact_phone = '+1234567890123456' WHERE id = 'a1000000-0000-4000-8000-000000000001'$$);

UPDATE addresses SET contact_phone = '+123456789012345' WHERE id = 'a1000000-0000-4000-8000-000000000001';
UPDATE addresses SET contact_phone = NULL WHERE id = 'a1000000-0000-4000-8000-000000000001';
SELECT pg_temp.assert('el telèfon és opcional', true);

ROLLBACK;
