-- 021 · Perfil públic de l'empresa arrendadora (US-20).
-- La presentació de l'empresa que veu el client al perfil públic, i la valoració mitjana de
-- l'empresa: la mitjana de totes les valoracions visibles dels seus productes (US-04).
-- Només depèn del Sprint 1 i de la 017 (valoracions): es pot aplicar en qualsevol ordre amb les
-- altres migracions del Sprint 3.

ALTER TABLE sellers
  ADD COLUMN IF NOT EXISTS description text CHECK (btrim(description) <> '' AND char_length(description) <= 2000);

-- Valoració de cada empresa: mitjana (amb un decimal) i nombre de valoracions visibles dels seus productes.
CREATE OR REPLACE VIEW seller_ratings AS
  SELECT p.seller_id,
         round(avg(r.rating), 1) AS average,
         count(*)::int           AS count
  FROM reviews r
  JOIN products p ON p.id = r.product_id
  WHERE NOT r.hidden
  GROUP BY p.seller_id;
