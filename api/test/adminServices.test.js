// US-22 · Assignació de serveis pel responsable d'operacions: rutes /api/admin/services amb el
// repositori simulat.
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { hashToken } from '../src/auth/tokens.js';
import { conflictError, notFoundError } from '../src/errors.js';

const SERVICE = 'd2000000-0000-4000-8000-000000000004';
const RIDER = 'b0000000-0000-4000-8000-000000000004';
const OTHER_RIDER = 'b0000000-0000-4000-8000-000000000006';
const USERS = {
  admin: { id: 'a1', status: 'active', roles: ['admin'] },
  customer: { id: 'u1', status: 'active', roles: ['customer'] },
};
const service = (rider = null) => ({ id: SERVICE, type: 'pickup', bookingNumber: 'B4-2030-000001', rider });
const state = {};
const serviceAssignmentRepository = {
  async listServices() { return [service()]; },
  async findService(id) { return id === SERVICE ? service() : null; },
  async ridersFor() { return [{ id: RIDER, free: true }, { id: OTHER_RIDER, free: false }]; },
  async assign(id, riderId, adminId) {
    state.assigned = [id, riderId, adminId];
    if (id !== SERVICE) throw notFoundError('Servicio no encontrado');
    if (riderId === OTHER_RIDER) throw conflictError('El repartidor ya tiene otro servicio a esa hora', { reason: 'SCHEDULE_CONFLICT' });
    return { service: service({ id: riderId }), previousRiderId: state.previous };
  },
};
const notificationRepository = {
  async create(userId, n) {
    if (state.failNotifications) throw new Error('error');
    state.notifications.push([userId, n]);
  },
};
const authRepository = { async findSessionUser(h) { return Object.entries(USERS).find(([n]) => hashToken(n) === h)?.[1] ?? null; } };

let server;
let base;
before(async () => {
  const app = createApp({ catalogRepository: { ping: async () => {} }, authRepository, loginAttempts: {}, mailer: {}, serviceAssignmentRepository, notificationRepository, logger: { error() {} } });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());
beforeEach(() => Object.assign(state, { assigned: null, previous: null, failNotifications: false, notifications: [] }));

async function call(method, path, { as = 'admin', body } = {}) {
  const headers = as ? { Cookie: `bloop4_session=${as}` } : {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
}

describe('US-22 · serveis del responsable d\'operacions', () => {
  it('només administradors: 401 sense sessió, 403 un client', async () => {
    assert.equal((await call('GET', '/admin/services', { as: null })).status, 401);
    assert.equal((await call('GET', '/admin/services', { as: 'customer' })).status, 403);
    assert.equal((await call('PUT', `/admin/services/${SERVICE}/rider`, { as: 'customer', body: { riderId: RIDER } })).status, 403);
    assert.equal(state.assigned, null);
  });

  it('llista els serveis actuals i els repartidors per a un servei', async () => {
    const list = await call('GET', '/admin/services');
    assert.deepEqual([list.status, list.body.data[0].rider], [200, null]);
    const riders = await call('GET', `/admin/services/${SERVICE}/riders`);
    assert.equal(riders.status, 200);
    assert.deepEqual(riders.body.data.riders.map((r) => r.free), [true, false]);
    assert.equal((await call('GET', '/admin/services/d2000000-0000-4000-8000-000000000999/riders')).status, 404);
    assert.equal((await call('GET', '/admin/services/servei/riders')).status, 400);
  });

  it('assigna el servei i avisa el repartidor nou', async () => {
    const res = await call('PUT', `/admin/services/${SERVICE}/rider`, { body: { riderId: RIDER.toUpperCase() } });
    assert.equal(res.status, 200);
    assert.deepEqual(state.assigned, [SERVICE, RIDER, 'a1']);
    assert.deepEqual(state.notifications, [
      [RIDER, { kind: 'service_assigned', title: 'Te han asignado la recogida de la reserva B4-2030-000001', link: `/repartidor/servicios/${SERVICE}` }],
    ]);
  });

  it('tornar-lo a assignar al mateix repartidor no l\'avisa; si l\'avís falla, l\'assignació es manté', async () => {
    state.previous = RIDER;
    assert.equal((await call('PUT', `/admin/services/${SERVICE}/rider`, { body: { riderId: RIDER } })).status, 200);
    assert.deepEqual(state.notifications, []);
    state.previous = null;
    state.failNotifications = true;
    assert.equal((await call('PUT', `/admin/services/${SERVICE}/rider`, { body: { riderId: RIDER } })).status, 200);
  });

  it('errors: sense repartidor 400, ocupat 409, servei que no existeix 404', async () => {
    for (const body of [{}, { riderId: 'pau' }, { riderId: 42 }]) {
      const res = await call('PUT', `/admin/services/${SERVICE}/rider`, { body });
      assert.deepEqual([res.status, res.body.error.details.field], [400, 'riderId'], JSON.stringify(body));
    }
    const busy = await call('PUT', `/admin/services/${SERVICE}/rider`, { body: { riderId: OTHER_RIDER } });
    assert.deepEqual([busy.status, busy.body.error.details.reason], [409, 'SCHEDULE_CONFLICT']);
    assert.equal((await call('PUT', '/admin/services/d2000000-0000-4000-8000-000000000999/rider', { body: { riderId: RIDER } })).status, 404);
  });
});
