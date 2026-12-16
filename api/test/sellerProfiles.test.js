// US-20 · Perfil públic de l'empresa arrendadora: GET /api/sellers/:id amb el repositori simulat.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

const SELLER = 'a0000000-0000-4000-8000-000000000001';
const profile = {
  id: SELLER,
  legalName: 'Sonido Levante S.L.',
  city: 'Valencia',
  description: 'Sonido profesional',
  rating: { average: '4.5', count: 2 },
  productCount: 1,
  products: [],
};
const asked = [];
const sellerProfileRepository = {
  async find(id) {
    asked.push(id);
    return id === SELLER ? profile : null;
  },
};

let server;
let base;
before(async () => {
  const app = createApp({ catalogRepository: { ping: async () => {} }, sellerProfileRepository, logger: { error() {} } });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());

describe('US-20 · GET /api/sellers/:id', () => {
  it('és públic: el perfil amb la valoració mitjana, sense sessió', async () => {
    const res = await fetch(`${base}/sellers/${SELLER.toUpperCase()}`);
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).data, profile);
    assert.equal(asked.at(-1), SELLER);
  });

  it('una empresa que no existeix → 404; un id mal format → 400', async () => {
    assert.equal((await fetch(`${base}/sellers/a0000000-0000-4000-8000-000000000999`)).status, 404);
    const bad = await fetch(`${base}/sellers/sonido`);
    assert.equal(bad.status, 400);
    assert.equal((await bad.json()).error.details.field, 'id');
  });
});
