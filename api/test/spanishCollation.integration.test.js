// #242 · Ordre alfabètic en castellà contra PostgreSQL: les llistes que veu l'usuari ordenen els noms
// amb accents, majúscules i minúscules i «ñ» com en castellà, a qualsevol imatge de PostgreSQL
// (a postgres:16-alpine, en_US.utf8 ordena per bytes). Es prova a través de les consultes reals.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createPool } from '../src/db.js';
import { createCatalogRepository } from '../src/repositories/catalogRepository.js';
import { createSellerRepository } from '../src/repositories/sellerRepository.js';
import { cleanup, createRiders } from '../test-support/bookingFixtures.js';

const NAMES = ['zona', 'Ñandú', 'Árbol', 'altavoz', 'Máquina', 'Mesa', 'nube', 'éter'];
const SPANISH = ['altavoz', 'Árbol', 'éter', 'Máquina', 'Mesa', 'nube', 'Ñandú', 'zona'];
const skip = !process.env.DATABASE_URL && 'sense DATABASE_URL';

describe('#242 · ordre alfabètic en castellà (PostgreSQL)', { skip }, () => {
  const pool = skip ? null : createPool();
  let sellerId;
  let categoryId;

  async function reset() {
    await pool.query("DELETE FROM products WHERE seller_id IN (SELECT id FROM sellers WHERE legal_name = 'Proves #242')");
    await pool.query("DELETE FROM sellers WHERE legal_name = 'Proves #242'");
    await pool.query("DELETE FROM categories WHERE slug = 'proves-242'");
    if (await pool.query("SELECT to_regclass('public.rider_details') AS t").then((r) => r.rows[0].t)) {
      await pool.query("DELETE FROM rider_details WHERE user_id IN (SELECT id FROM users WHERE email LIKE '%@test.invalid')");
    }
    await cleanup(pool);
  }

  before(async () => {
    if (!pool) return;
    await reset();
    sellerId = (await pool.query("INSERT INTO sellers (legal_name, city) VALUES ('Proves #242', 'València') RETURNING id")).rows[0].id;
    categoryId = (await pool.query("INSERT INTO categories (name, slug) VALUES ('Proves 242', 'proves-242') RETURNING id")).rows[0].id;
    for (const name of NAMES) {
      await pool.query("INSERT INTO products (seller_id, category_id, name, daily_price, status) VALUES ($1, $2, $3, 1, 'published')", [sellerId, categoryId, name]);
    }
  });
  after(async () => {
    if (!pool) return;
    await reset();
    await pool.end();
  });

  it('catàleg: sense cerca, els productes surten en ordre alfabètic castellà', async () => {
    const { items } = await createCatalogRepository(pool).listProducts({ categoryIds: [categoryId], limit: 50, offset: 0 });
    assert.deepEqual(items.map((p) => p.name), SPANISH);
  });

  it('panell del venedor: els seus productes, en el mateix ordre', async () => {
    const products = await createSellerRepository(pool).listProducts(sellerId);
    assert.deepEqual(products.map((p) => p.name), SPANISH);
  });

  it('la cerca no distingeix accents ni majúscules (igual que abans de canviar la intercalació)', async () => {
    const catalog = createCatalogRepository(pool);
    for (const [q, expected] of [['arbol', 'Árbol'], ['ÑANDU', 'Ñandú'], ['maquina', 'Máquina']]) {
      const { items } = await catalog.listProducts({ categoryIds: [categoryId], q, limit: 50, offset: 0 });
      assert.equal(items[0]?.name, expected, q);
    }
  });

  it('noms de persona (repartidors i, si hi és, el llistat de US-24) amb accents i «ñ» en ordre castellà', async () => {
    const hasDetails = (await pool.query("SELECT to_regclass('public.rider_details') AS t")).rows[0].t;
    const riders = await createRiders(pool, 4, 'van');
    const names = ['Óscar Zapata', 'ñoño Pérez', 'Álvaro Gil', 'bea Ruiz'];
    for (const [i, id] of riders.entries()) await pool.query('UPDATE users SET full_name = $2 WHERE id = $1', [id, names[i]]);
    const { rows } = await pool.query('SELECT full_name FROM users WHERE id = ANY($1::uuid[]) ORDER BY full_name', [riders]);
    assert.deepEqual(rows.map((r) => r.full_name), ['Álvaro Gil', 'bea Ruiz', 'ñoño Pérez', 'Óscar Zapata']);
    // El llistat del panell (US-24) només hi és si la història ja és a dev: el fix no en depèn.
    if (hasDetails) {
      const { createRiderOnboardingRepository } = await import('../src/repositories/riderOnboardingRepository.js');
      const listed = (await createRiderOnboardingRepository(pool).list()).filter((r) => riders.includes(r.id)).map((r) => r.fullName);
      assert.deepEqual(listed, ['Álvaro Gil', 'bea Ruiz', 'ñoño Pérez', 'Óscar Zapata']);
    }
  });
});
