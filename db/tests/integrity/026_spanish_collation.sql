-- Proves d'integritat de l'ordre alfabètic en castellà (026, #242).
-- (El runner hi posa _helpers.sql al davant.)

SELECT pg_temp.assert('els noms que veu l''usuari tenen la intercalació es-x-icu',
  (SELECT count(*) FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_collation co ON co.oid = a.attcollation
   WHERE co.collname = 'es-x-icu'
     AND (c.relname, a.attname) IN (('products', 'name'), ('categories', 'name'), ('sellers', 'legal_name'), ('users', 'full_name'))) = 4);

-- to_regclass() torna NULL si la taula no hi és (US-24 encara no és a dev): aleshores no hi ha res a comprovar.
SELECT pg_temp.assert('la fitxa del repartidor (US-24), si ja hi és, també',
  (SELECT coalesce(bool_and(co.collname = 'es-x-icu'), true) FROM pg_attribute a JOIN pg_collation co ON co.oid = a.attcollation
   WHERE a.attrelid = to_regclass('public.rider_details') AND a.attname = 'full_name'));

SELECT pg_temp.assert('els índexs de la cerca del catàleg són vàlids',
  (SELECT bool_and(indisvalid) FROM pg_index
   WHERE indexrelid IN ('products_name_fts_idx'::regclass, 'products_name_trgm_idx'::regclass)));

-- Ordre: accents, majúscules i minúscules i «ñ» (amb en_US.utf8 a Alpine sortiria «Mesa > Máquina > Zeta > altavoz > Árbol > Ñandú»).
INSERT INTO categories (name, slug) VALUES ('zona', 'proves-026-z'), ('Ñandú', 'proves-026-n'), ('Árbol', 'proves-026-a'),
  ('altavoz', 'proves-026-b'), ('Máquina', 'proves-026-m'), ('Mesa', 'proves-026-e'), ('nube', 'proves-026-u'), ('éter', 'proves-026-t');
SELECT pg_temp.assert('ordre alfabètic en castellà',
  (SELECT array_agg(name ORDER BY name) FROM categories WHERE slug LIKE 'proves-026-%')
  = ARRAY['altavoz', 'Árbol', 'éter', 'Máquina', 'Mesa', 'nube', 'Ñandú', 'zona']);

SELECT pg_temp.assert('la igualtat continua distingint majúscules i accents',
  NOT EXISTS (SELECT 1 FROM categories a JOIN categories b ON a.name = b.name AND a.id <> b.id WHERE a.slug LIKE 'proves-026-%'));

ROLLBACK;
