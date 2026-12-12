// US-24 · Alta de repartidors contra PostgreSQL: rol, vehicle i fitxa en una sola transacció, i els
// casos que no es poden donar d'alta.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createPool } from '../src/db.js';
import { createRiderOnboardingRepository } from '../src/repositories/riderOnboardingRepository.js';
import { cleanup, createCustomers } from '../test-support/bookingFixtures.js';

const ADMIN = 'b0000000-0000-4000-8000-000000000005';
const skip = !process.env.DATABASE_URL && 'sense DATABASE_URL';
const DETAILS = { fullName: 'Rider de Prova', nationalId: '00000000T', drivingLicense: 'B', address: 'Calle Prova 1, Valencia', weeklyHours: 30, comments: null, vehicleType: 'van' };

describe('US-24 · riderOnboardingRepository (PostgreSQL)', { skip }, () => {
  const pool = skip ? null : createPool();
  const repo = skip ? null : createRiderOnboardingRepository(pool);

  async function reset() {
    await pool.query("DELETE FROM rider_details WHERE user_id IN (SELECT id FROM users WHERE email LIKE '%@test.invalid')");
    await cleanup(pool);
  }
  const emailOf = async (id) => (await pool.query('SELECT email FROM users WHERE id = $1', [id])).rows[0].email;

  before(async () => { if (pool) await reset(); });
  after(async () => {
    if (!pool) return;
    await reset();
    await pool.end();
  });

  it('converteix el compte en repartidor amb el vehicle i la fitxa', async () => {
    const [userId] = await createCustomers(pool, 1, 'onboard');
    const created = await repo.create({ ...DETAILS, email: await emailOf(userId) }, ADMIN);
    assert.deepEqual(created, { id: userId, fullName: 'Rider de Prova' });
    const roles = (await pool.query('SELECT role FROM user_roles WHERE user_id = $1 ORDER BY role', [userId])).rows.map((r) => r.role);
    assert.deepEqual(roles, ['customer', 'rider']);
    const rider = (await repo.list()).find((r) => r.id === userId);
    assert.deepEqual([rider.fullName, rider.vehicle.type, rider.drivingLicense, rider.weeklyHours], ['Rider de Prova', 'van', 'B', 30]);
  });

  it('el llistat inclou els riders dels seeds', async () => {
    const names = (await repo.list()).map((r) => r.fullName);
    assert.ok(names.includes('Pau Rider') && names.includes('Marta Rider'));
  });

  it('errors: correu desconegut 404, compte no actiu 400, ja és repartidor o DNI repetit 409, vehicle 400', async () => {
    await assert.rejects(repo.create({ ...DETAILS, email: 'ningu@test.invalid' }, ADMIN), (err) => err.status === 404);

    const [inactive] = await createCustomers(pool, 1, 'onboard');
    await pool.query("UPDATE users SET status = 'suspended' WHERE id = $1", [inactive]);
    await assert.rejects(repo.create({ ...DETAILS, email: await emailOf(inactive) }, ADMIN), (err) => err.status === 400 && err.details.field === 'email');

    const [first, second] = await createCustomers(pool, 2, 'onboard');
    await repo.create({ ...DETAILS, nationalId: '87654321X', email: await emailOf(first) }, ADMIN);
    await assert.rejects(repo.create({ ...DETAILS, nationalId: 'X1234567L', email: await emailOf(first) }, ADMIN), (err) => err.status === 409 && err.details.field === 'email');
    await assert.rejects(repo.create({ ...DETAILS, nationalId: '87654321X', email: await emailOf(second) }, ADMIN), (err) => err.status === 409 && err.details.field === 'nationalId');
    await assert.rejects(repo.create({ ...DETAILS, nationalId: 'Y0000000Z', vehicleType: 'helicopter', email: await emailOf(second) }, ADMIN), (err) => err.status === 400);
    // El compte del segon no ha quedat a mitges: ni rol ni perfil de repartidor.
    const roles = (await pool.query('SELECT role FROM user_roles WHERE user_id = $1', [second])).rows.map((r) => r.role);
    assert.deepEqual(roles, ['customer']);
  });
});
