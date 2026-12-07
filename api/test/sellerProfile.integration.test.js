// US-20 · Perfil públic de l'empresa contra PostgreSQL: la valoració mitjana és la de totes les
// valoracions visibles dels seus productes, i només hi surten els productes publicats.
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createPool } from '../src/db.js';
import { createSellerProfileRepository } from '../src/repositories/sellerProfileRepository.js';

const SONIDO = 'a0000000-0000-4000-8000-000000000001';
const TURIA = 'a0000000-0000-4000-8000-000000000002';
const skip = !process.env.DATABASE_URL && 'sense DATABASE_URL';

describe('US-20 · sellerProfileRepository (PostgreSQL)', { skip }, () => {
  const pool = skip ? null : createPool();
  const repo = skip ? null : createSellerProfileRepository(pool);
  after(async () => { if (pool) await pool.end(); });

  /** Mitjana (un decimal) i nombre de valoracions visibles dels productes del venedor, calculat a part. */
  async function expected(sellerId) {
    const { rows } = await pool.query(
      `SELECT round(avg(r.rating), 1)::text AS average, count(r.id)::int AS count
       FROM reviews r JOIN products p ON p.id = r.product_id WHERE p.seller_id = $1 AND NOT r.hidden`,
      [sellerId],
    );
    return { average: rows[0].count ? rows[0].average : null, count: rows[0].count };
  }

  it('dades de l\'empresa i valoració mitjana de tots els seus productes', async () => {
    const profile = await repo.find(SONIDO);
    assert.equal(profile.legalName, 'Sonido Levante S.L.');
    assert.equal(profile.city, 'Valencia');
    assert.match(profile.description, /sonido/i);
    assert.deepEqual(profile.rating, await expected(SONIDO));
    assert.ok(profile.rating.count >= 2, 'l\'altaveu té dues valoracions als seeds');
    // La mitjana de l'empresa és la de totes les valoracions, no la mitjana de les mitjanes.
    const altavoz = profile.products.find((p) => p.name.startsWith('Altavoz'));
    assert.deepEqual(altavoz.rating, { average: '4.5', count: altavoz.rating.count });
  });

  it('només els productes publicats, per ordre alfabètic', async () => {
    const profile = await repo.find(SONIDO);
    const { rows } = await pool.query("SELECT count(*)::int AS n FROM products WHERE seller_id = $1 AND status = 'published'", [SONIDO]);
    assert.equal(profile.productCount, rows[0].n);
    assert.equal(profile.products.length, rows[0].n);
    // Ordre alfabètic calculat a part, en JavaScript: com la intercalació de la BD, no separa «á» d'«a»
    // ni majúscules de minúscules («Máquina» va entre «Foco» i «Mesa»).
    const names = profile.products.map((p) => p.name);
    assert.deepEqual(names, [...names].sort(new Intl.Collator('es', { sensitivity: 'base' }).compare));
  });

  it('una empresa sense valoracions té la mitjana buida; una que no existeix → null', async () => {
    const { rows } = await pool.query("INSERT INTO sellers (legal_name, city) VALUES ('Empresa de prova US-20', 'Alzira') RETURNING id");
    try {
      const profile = await repo.find(rows[0].id);
      assert.deepEqual([profile.rating, profile.productCount, profile.products, profile.description], [{ average: null, count: 0 }, 0, [], null]);
    } finally {
      await pool.query('DELETE FROM sellers WHERE id = $1', [rows[0].id]);
    }
    assert.equal(await repo.find('a0000000-0000-4000-8000-000000000999'), null);
    assert.ok((await repo.find(TURIA)).legalName);
  });
});
