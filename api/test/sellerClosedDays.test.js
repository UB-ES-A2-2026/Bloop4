// US-18 · Dies tancats del venedor: rutes /api/seller/closed-days amb el repositori simulat.
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { errorHandler } from '../src/errors.js';
import { createApp } from '../src/app.js';
import { hashToken } from '../src/auth/tokens.js';
import { MAX_CLOSED_DAYS, parseClosedDays, sellerClosedDaysRouter } from '../src/routes/sellerClosedDays.js';

const SELLER = 'a0000000-0000-4000-8000-000000000002';
const USERS = {
  seller: { id: 'u-s', status: 'active', roles: ['seller'], seller: { id: SELLER } },
  orphan: { id: 'u-o', status: 'active', roles: ['seller'], seller: null },
  customer: { id: 'u-c', status: 'active', roles: ['customer'] },
};
const state = {};
const closedDaysRepository = {
  async list(sellerId) {
    state.listed = sellerId;
    return ['2030-12-25'];
  },
  async replaceUpcoming(sellerId, days) {
    state.saved = [sellerId, days];
    return days;
  },
};
const authRepository = { async findSessionUser(h) { return Object.entries(USERS).find(([n]) => hashToken(n) === h)?.[1] ?? null; } };

let server;
let base;
before(async () => {
  const app = createApp({ catalogRepository: { ping: async () => {} }, authRepository, loginAttempts: {}, mailer: {}, closedDaysRepository, logger: { error() {} } });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());
beforeEach(() => Object.assign(state, { listed: null, saved: null }));

async function call(method, path, { as = 'seller', body } = {}) {
  const headers = as ? { Cookie: `bloop4_session=${as}` } : {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
}

describe('US-18 · /api/seller/closed-days', () => {
  it('només el venedor amb empresa: 401 sense sessió, 403 un client o sense empresa', async () => {
    assert.equal((await call('GET', '/seller/closed-days', { as: null })).status, 401);
    assert.equal((await call('GET', '/seller/closed-days', { as: 'customer' })).status, 403);
    assert.equal((await call('PUT', '/seller/closed-days', { as: 'orphan', body: { days: [] } })).status, 403);
    assert.deepEqual([state.listed, state.saved], [null, null]);
  });

  it('el venedor veu els seus dies tancats i en desa de nous, sense repetits i ordenats', async () => {
    const res = await call('GET', '/seller/closed-days');
    assert.deepEqual([res.status, res.body.data.days, state.listed], [200, ['2030-12-25'], SELLER]);
    const saved = await call('PUT', '/seller/closed-days', { body: { days: ['2030-12-31', '2030-12-24', '2030-12-31'] } });
    assert.equal(saved.status, 200);
    assert.deepEqual(state.saved, [SELLER, ['2030-12-24', '2030-12-31']]);
  });

  it('dates que no existeixen o mal escrites → 400', async () => {
    for (const day of ['2030-02-30', '2030-13-01', '31/12/2030', '2030-1-1', '', 20301231, null]) {
      const res = await call('PUT', '/seller/closed-days', { body: { days: [day] } });
      assert.equal(res.status, 400, String(day));
      assert.equal(res.body.error.details.field, 'days');
    }
    assert.equal((await call('PUT', '/seller/closed-days', { body: { days: '2030-12-25' } })).status, 400);
    assert.equal(state.saved, null);
  });
});

describe('US-18 · dies passats i límits (amb `now` fix)', () => {
  const now = () => new Date('2030-06-15T10:00:00+02:00');

  it('avui es pot tancar; ahir, no (dia de Madrid)', () => {
    assert.deepEqual(parseClosedDays(['2030-06-15'], now()), ['2030-06-15']);
    assert.throws(() => parseClosedDays(['2030-06-14'], now()), /días pasados/);
    // Les 23:30 del 14 a UTC ja són el 15 a Madrid.
    assert.deepEqual(parseClosedDays(['2030-06-15'], new Date('2030-06-14T23:30:00Z')), ['2030-06-15']);
  });

  it(`com a molt ${MAX_CLOSED_DAYS} dies d'una vegada`, () => {
    const days = Array.from({ length: MAX_CLOSED_DAYS + 1 }, (_, i) => new Date(Date.UTC(2031, 0, 1 + i)).toISOString().slice(0, 10));
    assert.equal(parseClosedDays(days.slice(0, MAX_CLOSED_DAYS), now()).length, MAX_CLOSED_DAYS);
    assert.throws(() => parseClosedDays(days, now()), /Como máximo/);
  });

  it('la ruta fa servir el rellotge injectat', async () => {
    const app = express();
    app.use(express.json());
    app.use((req, res, next) => {
      req.user = USERS.seller;
      next();
    });
    app.use('/api/seller', sellerClosedDaysRouter({ closedDaysRepository }, { now }));
    app.use(errorHandler({ error() {} }));
    const local = app.listen(0);
    await new Promise((r) => local.once('listening', r));
    const url = `http://127.0.0.1:${local.address().port}/api/seller/closed-days`;
    const put = (days) => fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ days }) });
    assert.equal((await put(['2030-06-14'])).status, 400);
    assert.equal((await put(['2030-06-15'])).status, 200);
    local.close();
  });
});
