// US-23 · Panell d'incidències contra PostgreSQL: només les obertes, de la més urgent (material
// danyat o que falta) a la menys, i dins del mateix nivell de la més antiga a la més nova.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createPool } from '../src/db.js';
import { createIncidentPanelRepository } from '../src/repositories/incidentPanelRepository.js';
import { assignServices, cleanup, confirmBooking, createCustomers, createReadyCart, createRiders } from '../test-support/bookingFixtures.js';

const ALTAVOZ = 'd0000000-0000-4000-8000-000000000001';
const ADMIN = 'b0000000-0000-4000-8000-000000000005';
const skip = !process.env.DATABASE_URL && 'sense DATABASE_URL';

describe('US-23 · incidentPanelRepository (PostgreSQL)', { skip }, () => {
  const pool = skip ? null : createPool();
  const repo = skip ? null : createIncidentPanelRepository(pool);
  const testServices = "SELECT d.id FROM deliveries d JOIN events e ON e.id = d.event_id JOIN users u ON u.id = e.customer_id WHERE u.email LIKE '%@test.invalid'";

  async function reset() {
    await pool.query(`DELETE FROM incidents WHERE delivery_id IN (${testServices})`);
    await cleanup(pool);
  }
  async function service(day) {
    const [customer] = await createCustomers(pool, 1, 'panel');
    const eventId = await createReadyCart(pool, customer, { productId: ALTAVOZ, day });
    await confirmBooking(pool, eventId);
    const [riderId] = await createRiders(pool, 1, 'van');
    return (await assignServices(pool, eventId, riderId)).delivery;
  }
  const incident = async (serviceId, kind, minutesAgo) =>
    (await pool.query(
      "INSERT INTO incidents (delivery_id, kind, description, created_at) VALUES ($1, $2, 'Prova del panell', now() - make_interval(mins => $3)) RETURNING id",
      [serviceId, kind, minutesAgo],
    )).rows[0].id;

  before(async () => { if (pool) await reset(); });
  after(async () => {
    if (!pool) return;
    await reset();
    await pool.end();
  });

  it('ordena per urgència i, dins de cada nivell, de la més antiga a la més nova', async () => {
    const serviceId = await service('2033-08-01');
    const other = await incident(serviceId, 'other', 300);
    const absent = await incident(serviceId, 'customer_absent', 200);
    const missingNew = await incident(serviceId, 'missing', 10);
    const damagedOld = await incident(serviceId, 'damaged', 100);
    const mine = (await repo.openByUrgency()).filter((i) => i.serviceId === serviceId);
    assert.deepEqual(mine.map((i) => i.id), [damagedOld, missingNew, absent, other]);
    assert.deepEqual(mine.map((i) => i.urgency), ['high', 'high', 'medium', 'low']);
    assert.match(mine[0].bookingNumber, /^B4-/);
    assert.deepEqual([mine[0].type, mine[0].seller.legalName], ['delivery', 'Sonido Levante S.L.']);
  });

  it('les resoltes ja no hi surten', async () => {
    const serviceId = await service('2033-08-02');
    const id = await incident(serviceId, 'damaged', 5);
    await pool.query("UPDATE incidents SET status = 'resolved', resolved_at = now(), resolved_by = $2, resolution_note = 'Resuelta' WHERE id = $1", [id, ADMIN]);
    assert.equal((await repo.openByUrgency()).some((i) => i.id === id), false);
  });

  it('la urgència la calcula la BD a partir del tipus (no es pot escriure)', async () => {
    const serviceId = await service('2033-08-03');
    await assert.rejects(
      pool.query("INSERT INTO incidents (delivery_id, kind, description, urgency) VALUES ($1, 'other', 'x', 3)", [serviceId]),
      (err) => err.code === '428C9',
    );
  });
});
