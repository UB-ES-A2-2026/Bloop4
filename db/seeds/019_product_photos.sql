-- Seeds · 019 · Una foto per a cada producte d'exemple que encara no en tenia: el catàleg mostra a
-- cada targeta la primera foto de la fitxa i un producte publicat sempre té com a mínim una foto.
-- Les fotos són il·lustracions SVG del frontend (/images/products/), com les de 002_product_details.sql.
INSERT INTO product_images (product_id, path, alt_text, sort_order) VALUES
  ('d0000000-0000-4000-8000-000000000002', '/images/products/subwoofer-activo-18.svg', 'Subwoofer activo de 18 pulgadas visto de frente', 0),
  ('d0000000-0000-4000-8000-000000000003', '/images/products/mesa-mezclas-16.svg',     'Mesa de mezclas digital con faders', 0),
  ('d0000000-0000-4000-8000-000000000004', '/images/products/microfono-mano.svg',      'Micrófono inalámbrico de mano', 0),
  ('d0000000-0000-4000-8000-000000000005', '/images/products/microfono-diadema.svg',   'Micrófono de diadema inalámbrico', 0),
  ('d0000000-0000-4000-8000-000000000007', '/images/products/cabeza-movil-beam.svg',   'Cabeza móvil Beam con haz de luz', 0),
  ('d0000000-0000-4000-8000-000000000008', '/images/products/maquina-humo.svg',        'Máquina de humo echando humo', 0),
  ('d0000000-0000-4000-8000-000000000010', '/images/products/silla-plegable.svg',      'Silla plegable acolchada negra', 0),
  ('d0000000-0000-4000-8000-000000000011', '/images/products/mesa-redonda-180.svg',    'Mesa redonda de 180 cm', 0),
  ('d0000000-0000-4000-8000-000000000012', '/images/products/mesa-imperial-240.svg',   'Mesa imperial de 240 por 100 cm', 0),
  ('d0000000-0000-4000-8000-000000000013', '/images/products/carpa-plegable-3x3.svg',  'Carpa plegable blanca de 3 por 3 metros', 0),
  ('d0000000-0000-4000-8000-000000000015', '/images/products/tarima-escenario.svg',    'Tarima de escenario modular', 0);
