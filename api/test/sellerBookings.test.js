// US-19 · Avís de reserves al venedor: rutes /api/seller/bookings i el gestor de `bookingConfirmed`,
// amb els repositoris simulats.
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { createHooks } from '../src/hooks.js';
import { hashToken } from '../src/auth/tokens.js';
import { conflictError, notFoundError } from '../src/errors.js';
import { itemsSummary, notifySellersInApp } from '../src/routes/sellerBookings.js';

const SELLER = 'a0000000-0000-4000-8000-000000000001';
const BOOKING = 'f0000000-0000-4000-8000-000000000001';
const OTHER = 'f0000000-0000-4000-8000-000000000099';
const USERS = {
  seller: { id: 'u-s', status: 'active', roles: ['seller'], seller: { id: SELLER, legalName: 'Sonido Levante S.L.' } },
  orphan: { id: 'u-o', status: 'active', roles: ['seller'], seller: null },
  customer: { id: 'u-c', status: 'active', roles: ['customer'] },
};
const booking = (response = null) => ({
  id: BOOKING,
  bookingNumber: 'B4-2030-000001',
  status: 'confirmed',
  items: [{ name: 'Altavoz', quantity: 3, dailyPrice: '45.00', currency: 'EUR' }],
  response,
});
const state = {};
const sellerBookingRepository = {
  async list(sellerId) {
    state.listFor = sellerId;
    return [booking()];
  },
  async find(id, sellerId) {
    state.findArgs = [id, sellerId];
    return id === BOOKING ? booking() : null;
  },
  async respond(id, sellerId, userId, response) {
    state.responded = [id, sellerId, userId, response];
    if (id === OTHER) throw notFoundError('Reserva no encontrada');
    if (state.alreadyResponded) throw conflictError('Ya has respondido a esta reserva', { reason: 'ALREADY_RESPONDED' });
    return booking({ ...response, respondedAt: 'ara' });
  },
  async customerOf() {
    return 'u-c';
  },
};
const notificationRepository = {
  async create(userId, notification) {
    if (state.failNotifications) throw new Error('BD caiguda');
    state.notifications.push([userId, notification]);
  },
};
const authRepository = { async findSessionUser(h) { return Object.entries(USERS).find(([n]) => hashToken(n) === h)?.[1] ?? null; } };
const hooks = createHooks();

let server;
let base;
before(async () => {
  const app = createApp({
    catalogRepository: { ping: async () => {} },
    authRepository,
    loginAttempts: {},
    mailer: {},
    hooks,
    sellerBookingRepository,
    notificationRepository,
    logger: { error() {} },
  });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());
beforeEach(() => Object.assign(state, { listFor: null, findArgs: null, responded: null, alreadyResponded: false, failNotifications: false, notifications: [] }));

async function call(method, path, { as = 'seller', body } = {}) {
  const headers = as ? { Cookie: `bloop4_session=${as}` } : {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
}

describe('US-19 · reserves del venedor', () => {
  it('només el venedor amb empresa: 401, 403 un client o sense empresa', async () => {
    assert.equal((await call('GET', '/seller/bookings', { as: null })).status, 401);
    assert.equal((await call('GET', '/seller/bookings', { as: 'customer' })).status, 403);
    assert.equal((await call('POST', `/seller/bookings/${BOOKING}/accept`, { as: 'orphan' })).status, 403);
    assert.equal(state.responded, null);
  });

  it('llista i detall de les reserves del venedor; una reserva d\'un altre és 404', async () => {
    const list = await call('GET', '/seller/bookings');
    assert.deepEqual([list.status, list.body.data[0].id, state.listFor], [200, BOOKING, SELLER]);
    const detail = await call('GET', `/seller/bookings/${BOOKING.toUpperCase()}`);
    assert.deepEqual([detail.status, state.findArgs], [200, [BOOKING, SELLER]]);
    assert.equal((await call('GET', `/seller/bookings/${OTHER}`)).status, 404);
    assert.equal((await call('GET', '/seller/bookings/no-es-un-id')).status, 400);
  });

  it('acceptar la reserva desa la resposta del venedor', async () => {
    const res = await call('POST', `/seller/bookings/${BOOKING}/accept`);
    assert.equal(res.status, 200);
    assert.deepEqual(state.responded, [BOOKING, SELLER, 'u-s', { decision: 'accepted' }]);
    assert.equal(res.body.data.response.decision, 'accepted');
    assert.deepEqual(state.notifications, []);
  });

  it('cancel·lar demana el motiu (5–1000 caràcters) i avisa el client', async () => {
    for (const reason of [undefined, '', '    ', 'curt', 'x'.repeat(1001)]) {
      const res = await call('POST', `/seller/bookings/${BOOKING}/reject`, { body: { reason } });
      assert.equal(res.status, 400, String(reason));
      assert.equal(res.body.error.details.field, 'reason');
    }
    assert.equal(state.responded, null);
    const res = await call('POST', `/seller/bookings/${BOOKING}/reject`, { body: { reason: '  Furgoneta averiada  ' } });
    assert.equal(res.status, 200);
    assert.deepEqual(state.responded[3], { decision: 'rejected', reason: 'Furgoneta averiada' });
    const [[to, notification]] = state.notifications;
    assert.equal(to, 'u-c');
    assert.match(notification.title, /Sonido Levante S\.L\. ha cancelado su parte de la reserva B4-2030-000001/);
    assert.deepEqual([notification.body, notification.link], ['Furgoneta averiada', `/reservas/${BOOKING}`]);
  });

  it('si l\'avís al client falla, la cancel·lació es manté', async () => {
    state.failNotifications = true;
    assert.equal((await call('POST', `/seller/bookings/${BOOKING}/reject`, { body: { reason: 'No tenemos stock' } })).status, 200);
  });

  it('respondre dues vegades → 409; una reserva que no és seva → 404', async () => {
    state.alreadyResponded = true;
    const twice = await call('POST', `/seller/bookings/${BOOKING}/accept`);
    assert.deepEqual([twice.status, twice.body.error.details.reason], [409, 'ALREADY_RESPONDED']);
    state.alreadyResponded = false;
    assert.equal((await call('POST', `/seller/bookings/${OTHER}/accept`)).status, 404);
  });

  it('quan es confirma una reserva, cada venedor amb compte rep l\'avís amb el seu material', async () => {
    await hooks.emit('bookingConfirmed', {
      booking: { id: BOOKING, bookingNumber: 'B4-2030-000001' },
      sellers: [
        { id: SELLER, legalName: 'Sonido Levante S.L.', userId: 'u-s' },
        { id: 'a-sense-compte', legalName: 'Sense compte', userId: null },
      ],
    });
    assert.equal(state.notifications.length, 1);
    const [to, notification] = state.notifications[0];
    assert.equal(to, 'u-s');
    assert.deepEqual(notification, {
      kind: 'new_booking',
      title: 'Nueva reserva B4-2030-000001',
      body: 'Material reservado: 3 × Altavoz',
      link: `/vendedor/reservas/${BOOKING}`,
    });
  });
});

describe('US-19 · notifySellersInApp', () => {
  it('un avís que falla no atura els altres ni la confirmació', async () => {
    const errors = [];
    const created = [];
    const handler = notifySellersInApp({
      sellerBookingRepository: { find: async (id, sellerId) => (sellerId === 's1' ? null : { items: [] }) },
      notificationRepository: {
        async create(userId, n) {
          if (userId === 'u1') throw new Error('error');
          created.push([userId, n.body]);
        },
      },
      logger: { error: (_, message) => errors.push(message) },
    });
    await handler({ booking: { id: 'b', bookingNumber: 'B4' }, sellers: [{ id: 's1', userId: 'u1', legalName: 'Una' }, { id: 's2', userId: 'u2', legalName: 'Dues' }] });
    assert.deepEqual(created, [['u2', null]]);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /Una/);
  });

  it('resum del material', () => {
    assert.equal(itemsSummary([{ quantity: 2, name: 'Sillas' }, { quantity: 1, name: 'Mesa' }]), '2 × Sillas, 1 × Mesa');
    assert.equal(itemsSummary([]), '');
  });
});
