// US-17 · Horari d'atenció del venedor: rutes /api/seller/hours amb el repositori simulat.
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { hashToken } from '../src/auth/tokens.js';
import { parseBlockedHours } from '../src/routes/sellerHours.js';

const SELLER = 'a0000000-0000-4000-8000-000000000001';
const USERS = {
  seller: { id: 'u-s', status: 'active', roles: ['seller'], seller: { id: SELLER, legalName: 'Sonido Levante S.L.' } },
  orphan: { id: 'u-o', status: 'active', roles: ['seller'], seller: null },
  pending: { id: 'u-p', status: 'pending_verification', roles: ['seller'], seller: { id: SELLER } },
  customer: { id: 'u-c', status: 'active', roles: ['customer'] },
};
const state = {};
const sellerHoursRepository = {
  async blockedHours(sellerId) {
    state.readFor = sellerId;
    return [{ weekday: 1, hour: 10 }];
  },
  async replaceBlockedHours(sellerId, blocked) {
    state.saved = [sellerId, blocked];
    return blocked;
  },
};
const authRepository = { async findSessionUser(h) { return Object.entries(USERS).find(([n]) => hashToken(n) === h)?.[1] ?? null; } };

let server;
let base;
before(async () => {
  const app = createApp({ catalogRepository: { ping: async () => {} }, authRepository, loginAttempts: {}, mailer: {}, sellerHoursRepository, logger: { error() {} } });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());
beforeEach(() => Object.assign(state, { readFor: null, saved: null }));

async function call(method, path, { as = 'seller', body } = {}) {
  const headers = as ? { Cookie: `bloop4_session=${as}` } : {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
}

describe('US-17 · /api/seller/hours', () => {
  it('només el venedor actiu amb empresa: 401, 403 (client, sense verificar, sense empresa)', async () => {
    assert.equal((await call('GET', '/seller/hours', { as: null })).status, 401);
    for (const as of ['customer', 'pending', 'orphan']) {
      assert.equal((await call('GET', '/seller/hours', { as })).status, 403, as);
      assert.equal((await call('PUT', '/seller/hours', { as, body: { blocked: [] } })).status, 403, as);
    }
    assert.deepEqual([state.readFor, state.saved], [null, null]);
  });

  it('el venedor llegeix les seves hores bloquejades', async () => {
    const res = await call('GET', '/seller/hours');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data.blocked, [{ weekday: 1, hour: 10 }]);
    assert.equal(state.readFor, SELLER);
  });

  it('desa les hores sense repetides i ordenades; una llista buida les treu totes', async () => {
    const res = await call('PUT', '/seller/hours', { body: { blocked: [{ weekday: 7, hour: 21 }, { weekday: 1, hour: 8 }, { weekday: 7, hour: 21 }] } });
    assert.equal(res.status, 200);
    assert.deepEqual(state.saved, [SELLER, [{ weekday: 1, hour: 8 }, { weekday: 7, hour: 21 }]]);
    assert.deepEqual(res.body.data.blocked, [{ weekday: 1, hour: 8 }, { weekday: 7, hour: 21 }]);
    assert.equal((await call('PUT', '/seller/hours', { body: { blocked: [] } })).status, 200);
    assert.deepEqual(state.saved, [SELLER, []]);
  });

  it('valors límit: dia de l\'1 al 7 i hora de 0 a 23, enters', async () => {
    for (const item of [{ weekday: 1, hour: 0 }, { weekday: 7, hour: 23 }]) {
      assert.equal((await call('PUT', '/seller/hours', { body: { blocked: [item] } })).status, 200, JSON.stringify(item));
    }
    state.saved = null;
    for (const item of [{ weekday: 0, hour: 10 }, { weekday: 8, hour: 10 }, { weekday: 1, hour: -1 }, { weekday: 1, hour: 24 }, { weekday: 1.5, hour: 10 }, { weekday: '1', hour: 10 }, { weekday: 1 }, null]) {
      const res = await call('PUT', '/seller/hours', { body: { blocked: [item] } });
      assert.equal(res.status, 400, JSON.stringify(item));
      assert.equal(res.body.error.details.field, 'blocked');
    }
    for (const body of [{}, { blocked: 'dilluns' }, { blocked: { weekday: 1, hour: 8 } }]) {
      assert.equal((await call('PUT', '/seller/hours', { body })).status, 400, JSON.stringify(body));
    }
    assert.equal(state.saved, null);
  });

  it('com a molt les 168 hores de la setmana', () => {
    const all = Array.from({ length: 168 }, (_, i) => ({ weekday: (i % 7) + 1, hour: Math.floor(i / 7) }));
    assert.equal(parseBlockedHours(all).length, 168);
    assert.throws(() => parseBlockedHours([...all, all[0]]), /Como máximo 168/);
  });
});
