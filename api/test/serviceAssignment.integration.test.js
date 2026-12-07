// US-22 · Assignació de serveis contra PostgreSQL: llista de serveis, riders lliures i no lliures,
// assignar i reassignar (amb el registre) i els casos que no es poden fer.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createPool } from '../src/db.js';
import { createServiceAssignmentRepository } from '../src/repositories/serviceAssignmentRepository.js';
import { assignService, cleanup, confirmBooking, createCustomers, createReadyCart, createRiders } from '../test-support/bookingFixtures.js';

const ALTAVOZ = 'd0000000-0000-4000-8000-000000000001';
const ADMIN = 'b0000000-0000-4000-8000-000000000005';
const skip = !process.env.DATABASE_URL && 'sense DATABASE_URL';

describe('US-22 · serviceAssignmentRepository (PostgreSQL)', { skip }, () => {
  const pool = skip ? null : createPool();
  const repo = skip ? null : createServiceAssignmentRepository(pool);
  const testServices = "SELECT d.id FROM deliveries d JOIN events e ON e.id = d.event_id JOIN users u ON u.id = e.customer_id WHERE u.email LIKE '%@test.invalid'";
  const testRiders = "SELECT id FROM users WHERE email LIKE '%@test.invalid'";

  async function reset() {
    await pool.query(`DELETE FROM service_assignments WHERE delivery_id IN (${testServices}) OR rider_id IN (${testRiders}) OR previous_rider_id IN (${testRiders})`);
    await cleanup(pool);
  }
  /** Reserva confirmada amb el lliurament (08:00) i la recollida (l'endemà a les 10:00) sense rider. */
  async function services(day) {
    const [customer] = await createCustomers(pool, 1, 'assign');
    const eventId = await createReadyCart(pool, customer, { productId: ALTAVOZ, day });
    await confirmBooking(pool, eventId);
    const { rows } = await pool.query('SELECT delivery_type, id FROM deliveries WHERE event_id = $1', [eventId]);
    return { eventId, ...Object.fromEntries(rows.map((r) => [r.delivery_type, r.id])) };
  }

  before(async () => { if (pool) await reset(); });
  after(async () => {
    if (!pool) return;
    await reset();
    await pool.end();
  });

  it('els serveis sense rider surten a la llista amb `rider: null`', async () => {
    const { delivery } = await services('2033-07-04');
    const listed = (await repo.listServices()).find((s) => s.id === delivery);
    assert.deepEqual([listed.type, listed.status, listed.rider, listed.zone.postalCode], ['delivery', 'pending', null, '46001']);
    assert.match(listed.bookingNumber, /^B4-/);
  });

  it('assigna, reassigna i ho registra; tornar-lo a assignar al mateix rider no fa res', async () => {
    const { delivery } = await services('2033-07-05');
    const [first, second] = await createRiders(pool, 2, 'van');
    const one = await repo.assign(delivery, first, ADMIN);
    assert.deepEqual([one.service.status, one.service.rider.id, one.previousRiderId], ['assigned', first, null]);
    const two = await repo.assign(delivery, second, ADMIN);
    assert.deepEqual([two.service.rider.id, two.previousRiderId], [second, first]);
    await repo.assign(delivery, second, ADMIN);
    const log = await pool.query('SELECT rider_id, previous_rider_id, assigned_by FROM service_assignments WHERE delivery_id = $1 ORDER BY assigned_at, id', [delivery]);
    assert.deepEqual(log.rows.map((r) => [r.rider_id, r.previous_rider_id, r.assigned_by]), [[first, null, ADMIN], [second, first, ADMIN]]);
  });

  it('riders per a un servei: lliures primer, amb el vehicle i si ja el tenen', async () => {
    const { delivery } = await services('2033-07-06');
    const busy = await services('2033-07-06');
    const [free, occupied] = await createRiders(pool, 2, 'van');
    const [bike] = await createRiders(pool, 1, 'cargo_bike');
    await assignService(pool, busy.delivery, occupied);
    const riders = await repo.ridersFor(delivery);
    const byId = Object.fromEntries(riders.map((r) => [r.id, r]));
    assert.deepEqual([byId[free].free, byId[free].fitsVehicle, byId[free].current], [true, true, false]);
    assert.deepEqual([byId[occupied].free, byId[bike].fitsVehicle], [false, false]);
    const firstBusy = riders.findIndex((r) => !r.free);
    assert.ok(riders.slice(firstBusy).every((r) => !r.free), 'els no lliures van al final');
    assert.equal(await repo.ridersFor('d2000000-0000-4000-8000-000000000999'), null);
  });

  it('errors: rider ocupat, vehicle petit, servei no assignable o inexistent, rider inexistent', async () => {
    const { delivery } = await services('2033-07-07');
    const other = await services('2033-07-07');
    const [occupied] = await createRiders(pool, 1, 'van');
    const [bike] = await createRiders(pool, 1, 'cargo_bike');
    await assignService(pool, other.delivery, occupied);
    await assert.rejects(repo.assign(delivery, occupied, ADMIN), (err) => err.details?.reason === 'SCHEDULE_CONFLICT');
    await assert.rejects(repo.assign(delivery, bike, ADMIN), (err) => err.details?.reason === 'VEHICLE_TOO_SMALL');
    await assert.rejects(repo.assign(delivery, 'b0000000-0000-4000-8000-000000000999', ADMIN), (err) => err.status === 404);
    await assert.rejects(repo.assign('d2000000-0000-4000-8000-000000000999', occupied, ADMIN), (err) => err.status === 404);
    await pool.query("UPDATE deliveries SET status = 'cancelled' WHERE id = $1", [delivery]);
    await assert.rejects(repo.assign(delivery, occupied, ADMIN), (err) => err.details?.reason === 'NOT_ASSIGNABLE');
    // Res d'això no ha quedat registrat.
    assert.equal((await pool.query('SELECT count(*)::int AS n FROM service_assignments WHERE delivery_id = $1', [delivery])).rows[0].n, 0);
  });
});
