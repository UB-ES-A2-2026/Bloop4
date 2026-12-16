// US-23 · Panell d'incidències: GET /api/admin/incident-panel amb el repositori simulat.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { hashToken } from '../src/auth/tokens.js';

const USERS = {
  admin: { id: 'a1', status: 'active', roles: ['admin'] },
  rider: { id: 'r1', status: 'active', roles: ['rider'] },
};
const incidents = [
  { id: 'i1', urgency: 'high', kind: 'damaged' },
  { id: 'i2', urgency: 'medium', kind: 'customer_absent' },
];
let reads = 0;
const incidentPanelRepository = {
  async openByUrgency() {
    reads += 1;
    return incidents;
  },
};
const authRepository = { async findSessionUser(h) { return Object.entries(USERS).find(([n]) => hashToken(n) === h)?.[1] ?? null; } };

let server;
let base;
before(async () => {
  const app = createApp({ catalogRepository: { ping: async () => {} }, authRepository, loginAttempts: {}, mailer: {}, incidentPanelRepository, logger: { error() {} } });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());

const get = (as) => fetch(`${base}/admin/incident-panel`, { headers: as ? { Cookie: `bloop4_session=${as}` } : {} });

describe('US-23 · panell d\'incidències', () => {
  it('només administradors: 401 sense sessió, 403 un rider', async () => {
    assert.equal((await get(null)).status, 401);
    assert.equal((await get('rider')).status, 403);
    assert.equal(reads, 0);
  });

  it('l\'administrador rep les incidències obertes en l\'ordre del repositori (per urgència), sense memòria cau', async () => {
    const res = await get('admin');
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.deepEqual((await res.json()).data, incidents);
  });
});
