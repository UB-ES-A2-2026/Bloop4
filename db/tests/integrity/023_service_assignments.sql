-- Proves d'integritat del registre d'assignacions de serveis (023, US-22).
-- (El runner hi posa _helpers.sql al davant.)

SELECT pg_temp.expect_error('reassignar al mateix rider no és una reassignació', '23514',
  $$INSERT INTO service_assignments (delivery_id, rider_id, previous_rider_id, assigned_by)
    VALUES ('d2000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000005')$$);

SELECT pg_temp.expect_error('només es pot assignar a un rider', '23503',
  $$INSERT INTO service_assignments (delivery_id, rider_id, assigned_by)
    VALUES ('d2000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000005')$$);

INSERT INTO service_assignments (delivery_id, rider_id, assigned_by)
VALUES ('d2000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000005');
SELECT pg_temp.assert('una assignació nova no té rider anterior',
  (SELECT previous_rider_id IS NULL FROM service_assignments WHERE delivery_id = 'd2000000-0000-4000-8000-000000000001'));

ROLLBACK;
