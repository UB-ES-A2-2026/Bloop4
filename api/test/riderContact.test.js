// US-21 · Contactar el client: GET /api/rider/services/:id/contact i el telèfon del lliurament
// (PUT /api/cart/delivery), amb els repositoris simulats.
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { hashToken } from '../src/auth/tokens.js';
import { parseContactPhone } from '../src/routes/delivery.js';

const ACTIVE = 'd1000000-0000-4000-8000-000000000001';
const DONE = 'd1000000-0000-4000-8000-000000000002';
const USERS = {
  rider: { id: 'r1', status: 'active', roles: ['rider'] },
  customer: { id: 'u1', status: 'active', roles: ['customer'] },
};
const state = {};
const riderRepository = {
  async findRider(userId) { return userId === 'r1' ? { userId: 'r1', vehicleType: 'van' } : null; },
  async findMine() { return null; },
};
const riderContactRepository = {
  async forRider(serviceId, riderId) {
    state.asked = [serviceId, riderId];
    if (serviceId === ACTIVE) return { serviceId, status: 'in_transit', customer: { fullName: 'Laura Cliente' }, phone: '+34600111222' };
    if (serviceId === DONE) return { serviceId, status: 'delivered', customer: { fullName: 'Laura Cliente' }, phone: '+34600111222' };
    return null;
  },
};
const authRepository = { async findSessionUser(h) { return Object.entries(USERS).find(([n]) => hashToken(n) === h)?.[1] ?? null; } };

let server;
let base;
before(async () => {
  const app = createApp({ catalogRepository: { ping: async () => {} }, authRepository, loginAttempts: {}, mailer: {}, riderRepository, riderContactRepository, logger: { error() {} } });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());
beforeEach(() => {
  state.asked = null;
});

async function call(path, as = 'rider') {
  const res = await fetch(base + path, { headers: as ? { Cookie: `bloop4_session=${as}` } : {} });
  return { status: res.status, headers: res.headers, body: await res.json() };
}

describe('US-21 · contacte del client per al rider', () => {
  it('només riders: 401 sense sessió, 403 un client', async () => {
    assert.equal((await call(`/rider/services/${ACTIVE}/contact`, null)).status, 401);
    assert.equal((await call(`/rider/services/${ACTIVE}/contact`, 'customer')).status, 403);
    assert.equal(state.asked, null);
  });

  it('el rider del servei en curs veu el telèfon del client (sense guardar-lo a la memòria cau)', async () => {
    const res = await call(`/rider/services/${ACTIVE}/contact`);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data, { serviceId: ACTIVE, status: 'in_transit', customer: { fullName: 'Laura Cliente' }, phone: '+34600111222' });
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.deepEqual(state.asked, [ACTIVE, 'r1']);
  });

  it('un servei d\'un altre → 404; un servei acabat → 409; un id mal format → 400', async () => {
    assert.equal((await call('/rider/services/d1000000-0000-4000-8000-000000000999/contact')).status, 404);
    const done = await call(`/rider/services/${DONE}/contact`);
    assert.deepEqual([done.status, done.body.error.details.reason], [409, 'NOT_ACTIVE']);
    assert.equal((await call('/rider/services/servei-1/contact')).status, 400);
  });
});

describe('US-21 · telèfon de contacte del lliurament', () => {
  it('és opcional i es desa sense espais, guions ni parèntesis', () => {
    for (const empty of [undefined, null, '', '   ']) assert.equal(parseContactPhone(empty), null);
    assert.equal(parseContactPhone('+34 600 11 12 22'), '+34600111222');
    assert.equal(parseContactPhone('(963) 123-456'), '963123456');
  });

  it('valors límit: de 9 a 15 xifres, amb + opcional', () => {
    assert.equal(parseContactPhone('600111222'), '600111222');
    assert.equal(parseContactPhone('+123456789012345'), '+123456789012345');
    for (const bad of ['60011122', '1234567890123456', '+34 600 ABC 222', '++34600111222', 600111222]) {
      assert.throws(() => parseContactPhone(bad), (err) => err.details?.field === 'contactPhone', String(bad));
    }
  });
});
