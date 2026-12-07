/**
 * Perfil públic d'una empresa arrendadora (US-20): les seves dades, la valoració mitjana (de totes
 * les valoracions visibles dels seus productes, vista `seller_ratings`) i els productes publicats.
 * No porta cap dada personal de l'usuari que gestiona l'empresa.
 */

const PROFILE = `
  SELECT s.id, s.legal_name, s.city, s.description,
         r.average AS rating_average, coalesce(r.count, 0) AS rating_count,
         (SELECT count(*)::int FROM products p WHERE p.seller_id = s.id AND p.status = 'published') AS product_count
  FROM sellers s
  LEFT JOIN seller_ratings r ON r.seller_id = s.id
  WHERE s.id = $1`;

const PRODUCTS = `
  SELECT p.id, p.name, p.daily_price, p.currency,
         (SELECT round(avg(rv.rating), 1) FROM reviews rv WHERE rv.product_id = p.id AND NOT rv.hidden) AS rating_average,
         (SELECT count(*)::int FROM reviews rv WHERE rv.product_id = p.id AND NOT rv.hidden) AS rating_count
  FROM products p
  WHERE p.seller_id = $1 AND p.status = 'published'
  -- Ordre alfabètic en castellà (ICU): no depèn del locale del sistema (a postgres:16-alpine,
  -- en_US.utf8 ordena per bytes i posaria «Máquina» després de «Micrófono»).
  ORDER BY p.name COLLATE "es-x-icu", p.id
  LIMIT 100`;

export function createSellerProfileRepository(pool) {
  return {
    /** Perfil públic de l'empresa, o null si no existeix. */
    async find(sellerId) {
      const { rows } = await pool.query(PROFILE, [sellerId]);
      const row = rows[0];
      if (!row) return null;
      const products = (await pool.query(PRODUCTS, [sellerId])).rows;
      return {
        id: row.id,
        legalName: row.legal_name,
        city: row.city,
        description: row.description,
        rating: { average: row.rating_average, count: row.rating_count },
        productCount: row.product_count,
        products: products.map((p) => ({
          id: p.id,
          name: p.name,
          dailyPrice: p.daily_price,
          currency: p.currency,
          rating: { average: p.rating_average, count: p.rating_count },
        })),
      };
    },
  };
}
