// US-24 · Alta de repartidors des del panell: GET /api/admin/riders i POST /api/admin/riders/onboarding
// amb el repositori simulat, i la validació de la fitxa (DNI/NIE amb la lletra de control).
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { hashToken } from '../src/auth/tokens.js';
import { conflictError } from '../src/errors.js';
import { isValidNationalId, parseRiderForm } from '../src/routes/adminRiderOnboarding.js';

const USERS = {
  admin: { id: 'a1', status: 'active', roles: ['admin'] },
  customer: { id: 'u1', status: 'active', roles: ['customer'] },
};
const FORM = {
  fullName: 'Carlos Candidato',
  email: 'Candidato@Example.com ',
  nationalId: '12345678-z',
  drivingLicense: 'b',
  address: 'Calle Mayor 1, Valencia',
  weeklyHours: '40',
  vehicleType: 'van',
  comments: '',
};
const state = {};
const riderOnboardingRepository = {
  async list() { return [{ id: 'r1', fullName: 'Pau Rider' }]; },
  async create(form, adminId) {
    state.created = [form, adminId];
    if (form.nationalId === 'X1234567L') throw conflictError('Ya hay un repartidor con ese DNI o NIE', { field: 'nationalId' });
    return { id: 'nou-id', fullName: form.fullName };
  },
};
const authRepository = { async findSessionUser(h) { return Object.entries(USERS).find(([n]) => hashToken(n) === h)?.[1] ?? null; } };

let server;
let base;
before(async () => {
  const app = createApp({ catalogRepository: { ping: async () => {} }, authRepository, loginAttempts: {}, mailer: {}, riderOnboardingRepository, logger: { error() {} } });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());
beforeEach(() => {
  state.created = null;
});

async function call(method, path, { as = 'admin', body } = {}) {
  const headers = as ? { Cookie: `bloop4_session=${as}` } : {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
}

describe('US-24 · alta de repartidors', () => {
  it('només administradors: 401 sense sessió, 403 un client', async () => {
    assert.equal((await call('GET', '/admin/riders', { as: null })).status, 401);
    assert.equal((await call('GET', '/admin/riders', { as: 'customer' })).status, 403);
    assert.equal((await call('POST', '/admin/riders/onboarding', { as: 'customer', body: FORM })).status, 403);
    assert.equal(state.created, null);
  });

  it('llista els repartidors', async () => {
    const res = await call('GET', '/admin/riders');
    assert.deepEqual([res.status, res.body.data[0].fullName], [200, 'Pau Rider']);
  });

  it('dona d\'alta el repartidor amb la fitxa normalitzada', async () => {
    const res = await call('POST', '/admin/riders/onboarding', { body: FORM });
    assert.equal(res.status, 201);
    assert.deepEqual(res.body.data, { id: 'nou-id', fullName: 'Carlos Candidato' });
    assert.deepEqual(state.created, [
      {
        fullName: 'Carlos Candidato',
        email: 'candidato@example.com',
        nationalId: '12345678Z',
        drivingLicense: 'B',
        address: 'Calle Mayor 1, Valencia',
        weeklyHours: 40,
        vehicleType: 'van',
        comments: null,
      },
      'a1',
    ]);
  });

  it('si falta informació obligatòria: 400 MISSING_FIELDS amb els camps', async () => {
    const res = await call('POST', '/admin/riders/onboarding', { body: { ...FORM, fullName: ' ', weeklyHours: '', address: undefined } });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'MISSING_FIELDS');
    assert.equal(res.body.error.message, 'Falta información obligatoria');
    assert.deepEqual(res.body.error.details.fields, ['fullName', 'address', 'weeklyHours']);
    assert.equal((await call('POST', '/admin/riders/onboarding', { body: {} })).body.error.details.fields.length, 7);
    assert.equal(state.created, null);
  });

  it('formats incorrectes: 400 amb el camp', async () => {
    const cases = [
      [{ email: 'no-es-un-correu' }, 'email'],
      [{ nationalId: '12345678A' }, 'nationalId'],
      [{ drivingLicense: 'Z' }, 'drivingLicense'],
      [{ weeklyHours: 0 }, 'weeklyHours'],
      [{ weeklyHours: 61 }, 'weeklyHours'],
      [{ weeklyHours: 20.5 }, 'weeklyHours'],
      [{ fullName: 'x'.repeat(121) }, 'fullName'],
      [{ address: 'x'.repeat(201) }, 'address'],
      [{ comments: 'x'.repeat(1001) }, 'comments'],
    ];
    for (const [change, field] of cases) {
      const res = await call('POST', '/admin/riders/onboarding', { body: { ...FORM, ...change } });
      assert.deepEqual([res.status, res.body.error.code, res.body.error.details.field], [400, 'VALIDATION_ERROR', field], JSON.stringify(change));
    }
  });

  it('valors límit de la jornada (1 i 60 h) i un DNI repetit → 409', async () => {
    assert.equal(parseRiderForm({ ...FORM, weeklyHours: 1 }).weeklyHours, 1);
    assert.equal(parseRiderForm({ ...FORM, weeklyHours: 60 }).weeklyHours, 60);
    const repeated = await call('POST', '/admin/riders/onboarding', { body: { ...FORM, nationalId: 'X1234567L' } });
    assert.deepEqual([repeated.status, repeated.body.error.details.field], [409, 'nationalId']);
  });

  it('DNI i NIE amb la lletra de control', () => {
    for (const ok of ['12345678Z', '00000000T', 'X1234567L', 'Y0000000Z', 'Z0000000M']) assert.equal(isValidNationalId(ok), true, ok);
    for (const bad of ['12345678A', '1234567Z', 'W1234567L', 'X1234567A', '', '12345678z']) assert.equal(isValidNationalId(bad), false, bad);
  });
});
