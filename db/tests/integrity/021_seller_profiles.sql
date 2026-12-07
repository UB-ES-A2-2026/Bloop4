-- Proves d'integritat del perfil públic de l'empresa (021, US-20).
-- (El runner hi posa _helpers.sql al davant.)

SELECT pg_temp.assert('les dues empreses dels seeds tenen presentació',
  (SELECT count(*) FROM sellers WHERE description IS NOT NULL) = 2);

SELECT pg_temp.assert('la valoració de Sonido és la mitjana de totes les valoracions visibles dels seus productes',
  (SELECT average FROM seller_ratings WHERE seller_id = 'a0000000-0000-4000-8000-000000000001')
  = (SELECT round(avg(r.rating), 1) FROM reviews r JOIN products p ON p.id = r.product_id
     WHERE p.seller_id = 'a0000000-0000-4000-8000-000000000001' AND NOT r.hidden));

SELECT pg_temp.expect_error('la presentació no pot ser buida', '23514',
  $$UPDATE sellers SET description = '   ' WHERE id = 'a0000000-0000-4000-8000-000000000001'$$);

SELECT pg_temp.expect_error('la presentació té com a molt 2.000 caràcters', '23514',
  $$UPDATE sellers SET description = repeat('a', 2001) WHERE id = 'a0000000-0000-4000-8000-000000000001'$$);

ROLLBACK;
