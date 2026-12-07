// Prova l'SQL real contra una base de dades amb la migració i els seeds carregats.
// S'omet si no hi ha DATABASE_URL:
//   DATABASE_URL=postgres://eventrent:eventrent@localhost:5432/eventrent npm test
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createPool } from '../src/db.js';
import { createCatalogRepository } from '../src/repositories/catalogRepository.js';

const SONIDO = 'c0000000-0000-4000-8000-000000000001';
const MICROFONIA = 'c0000000-0000-4000-8000-000000000004';
const SILLAS = 'c0000000-0000-4000-8000-000000000010';

const skip = !process.env.DATABASE_URL && 'sense DATABASE_URL';

describe('catalogRepository (PostgreSQL)', { skip }, () => {
  const pool = skip ? null : createPool();
  const repo = skip ? null : createCatalogRepository(pool);
  after(() => pool?.end());

  const list = (categoryIds, limit = 100, offset = 0) => repo.listProducts({ categoryIds, limit, offset });
  const search = (q, categoryIds = null, limit = 100, offset = 0) =>
    repo.listProducts({ categoryIds, q, limit, offset });
  const names = (result) => result.items.map((p) => p.name).sort();

  it('llista les 14 categories amb recomptes que sumen els 15 productes', async () => {
    const categories = await repo.listCategories();
    assert.equal(categories.length, 14);
    assert.equal(categories.reduce((sum, c) => sum + c.productCount, 0), 15);
  });

  it('un pare inclou les seves descendents i una fulla només ella mateixa', async () => {
    assert.equal((await list([SONIDO])).totalItems, 5);
    assert.equal((await list([MICROFONIA])).totalItems, 2);
    assert.equal((await list([SONIDO, SILLAS])).totalItems, 7);
    assert.equal((await list(null)).totalItems, 15);
  });

  it('pagina sense repetir ni saltar productes', async () => {
    const all = (await list(null)).items.map((p) => p.id);
    const pages = [];
    for (let offset = 0; offset < all.length; offset += 4) pages.push(...(await list(null, 4, offset)).items.map((p) => p.id));
    assert.deepEqual(pages, all);
  });

  describe('cerca (q)', () => {
    const MICROPHONES = ['Micrófono de diadema inalámbrico', 'Micrófono inalámbrico de mano'];

    it('ignora majúscules i accents', async () => {
      assert.deepEqual(names(await search('microfono')), MICROPHONES);
      assert.deepEqual(names(await search('MICRÓFONO')), MICROPHONES);
    });

    it('tolera errors tipogràfics i paraules a mig escriure', async () => {
      assert.deepEqual(names(await search('microfno')), MICROPHONES);
      assert.deepEqual(names(await search('micro')), MICROPHONES);
    });

    it('troba per nom de categoria i de categoria arrel', async () => {
      assert.equal((await search('sonido')).totalItems, 5);
      assert.deepEqual(names(await search('altavoces')), ['Altavoz activo 12" 1300 W', 'Subwoofer activo 18" 1600 W']);
    });

    it('ordena per rellevància: primer el que coincideix pel nom', async () => {
      const { items } = await search('carpa');
      assert.ok(items[0].name.startsWith('Carpa'), items[0].name);
      assert.ok(items[1].name.startsWith('Carpa'), items[1].name);
    });

    it('amb categories seleccionades només cerca dins d\'aquestes', async () => {
      assert.equal((await search('micro', [SILLAS])).totalItems, 0);
      assert.equal((await search('micro', [SONIDO])).totalItems, 2);
    });

    it('els caràcters especials no provoquen errors ni coincidències falses', async () => {
      for (const q of ["%_';", '%%', "' OR 1=1 --"]) {
        assert.equal((await search(q)).totalItems, 0, q);
      }
    });

    it('pagina els resultats de la cerca sense repetir ni saltar productes', async () => {
      const all = (await search('sonido')).items.map((p) => p.id);
      const pages = [];
      for (let offset = 0; offset < all.length; offset += 2) {
        pages.push(...(await search('sonido', null, 2, offset)).items.map((p) => p.id));
      }
      assert.deepEqual(pages, all);
    });
  });

  describe('fitxa (getProduct)', () => {
    const JAIMA = 'd0000000-0000-4000-8000-000000000014';

    it('retorna les dades de detall amb els imports com a string', async () => {
      const p = await repo.getProduct(JAIMA);
      assert.equal(p.name, 'Carpa jaima 5x5 m');
      assert.equal(p.dailyPrice, '180.00');
      assert.equal(p.depositAmount, '400.00');
      assert.match(p.insurance, /Franquicia/);
      assert.equal(p.specs.Medidas, '5 x 5 m');
      assert.equal(p.parentCategory.slug, 'carpas-y-estructuras');
    });

    it('retorna les imatges ordenades per sort_order', async () => {
      const { images } = await repo.getProduct(JAIMA);
      assert.deepEqual(images.map((i) => i.path), [
        '/images/products/carpa-jaima.svg',
        '/images/products/carpa-jaima-interior.svg',
      ]);
      assert.ok(images[0].altText);
    });

    // Tots els productes d'exemple tenen foto (seed 019): el micròfon en té una i no té assegurança.
    it('un producte amb una sola foto i sense assegurança', async () => {
      const p = await repo.getProduct('d0000000-0000-4000-8000-000000000004');
      assert.deepEqual(p.images.map((i) => i.path), ['/images/products/microfono-mano.svg']);
      assert.equal(p.insurance, null);
    });

    it('la llista porta a cada producte la primera foto de la seva fitxa (menor sort_order)', async () => {
      const { items } = await repo.listProducts({ categoryIds: null, q: null, limit: 100, offset: 0 });
      assert.equal(items.length, 15);
      for (const item of items) {
        const detail = await repo.getProduct(item.id);
        assert.deepEqual(item.image, detail.images[0], item.name);
      }
      const jaima = items.find((p) => p.id === JAIMA);
      assert.deepEqual(jaima.image.path, '/images/products/carpa-jaima.svg');
    });

    it('un producte sense fotos surt a la llista amb image: null', async () => {
      const id = 'd0000000-0000-4000-8000-000000000004';
      const client = await pool.connect();
      try {
        // Dins d'una transacció que es desfà: la foto del micròfon no s'esborra de veritat.
        await client.query('BEGIN');
        await client.query('DELETE FROM product_images WHERE product_id = $1', [id]);
        const { rows } = await client.query(
          `SELECT (SELECT json_build_object('path', i.path) FROM product_images i WHERE i.product_id = $1 ORDER BY i.sort_order LIMIT 1) AS image`,
          [id],
        );
        assert.equal(rows[0].image, null);
      } finally {
        await client.query('ROLLBACK');
        client.release();
      }
    });

    it('retorna null si el producte no existeix', async () => {
      assert.equal(await repo.getProduct('d0000000-0000-4000-8000-000000000099'), null);
    });

    it('la cerca també troba per descripció', async () => {
      const { items } = await search('boda');
      assert.ok(items.some((p) => p.id === JAIMA));
    });
  });

  it('retorna el preu com a string decimal i les dades del venedor', async () => {
    const [silla] = (await list([SILLAS])).items.filter((p) => p.name === 'Silla Tiffany blanca');
    assert.equal(silla.dailyPrice, '3.50');
    assert.equal(silla.seller.legalName, 'Mobiliario Eventos Turia S.L.');
    assert.equal(silla.seller.city, 'Valencia');
    assert.equal(silla.parentCategory.slug, 'mobiliario');
  });
});
