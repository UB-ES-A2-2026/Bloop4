-- Proves d'integritat del nivell d'urgència de les incidències (024, US-23).
-- (El runner hi posa _helpers.sql al davant.)

INSERT INTO incidents (delivery_id, kind, description) VALUES
  ('d2000000-0000-4000-8000-000000000001', 'damaged', 'Danyat'),
  ('d2000000-0000-4000-8000-000000000001', 'missing', 'Falta'),
  ('d2000000-0000-4000-8000-000000000001', 'customer_absent', 'Absent'),
  ('d2000000-0000-4000-8000-000000000001', 'other', 'Altres');

SELECT pg_temp.assert('la urgència surt del tipus (per descripció: absent 2, altres 1, danyat 3, falta 3)',
  (SELECT array_agg(urgency ORDER BY description) FROM incidents WHERE delivery_id = 'd2000000-0000-4000-8000-000000000001')
  = ARRAY[2, 1, 3, 3]::smallint[]);

SELECT pg_temp.expect_error('la urgència no es pot escriure a mà', '428C9',
  $$UPDATE incidents SET urgency = 1 WHERE kind = 'damaged'$$);

ROLLBACK;
