// US-17 · Horari d'atenció contra PostgreSQL: desar i llegir les hores bloquejades, i que una franja
// de lliurament no es pugui triar si el venedor té bloquejada alguna de les seves dues hores.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createPool } from '../src/db.js';
import { createSellerHoursRepository } from '../src/repositories/sellerHoursRepository.js';
import { createDeliveryRepository } from '../src/repositories/deliveryRepository.js';
import { cleanup, createCustomers, createReadyCart } from '../test-support/bookingFixtures.js';

const SONIDO = 'a0000000-0000-4000-8000-000000000001';
const FOCO = 'd0000000-0000-4000-8000-000000000006'; // producte de Sonido
const skip = !process.env.DATABASE_URL && 'sense DATABASE_URL';

describe('US-17 · sellerHoursRepository (PostgreSQL)', { skip }, () => {
  const pool = skip ? null : createPool();
  const hours = skip ? null : createSellerHoursRepository(pool);
  const delivery = skip ? null : createDeliveryRepository(pool);
  let original = [];

  before(async () => {
    if (!pool) return;
    await cleanup(pool);
    original = await hours.blockedHours(SONIDO);
  });
  after(async () => {
    if (!pool) return;
    await hours.replaceBlockedHours(SONIDO, original);
    await cleanup(pool);
    await pool.end();
  });

  it('substitueix totes les hores bloquejades del venedor i les retorna ordenades', async () => {
    const saved = await hours.replaceBlockedHours(SONIDO, [{ weekday: 7, hour: 21 }, { weekday: 1, hour: 8 }]);
    assert.deepEqual(saved, [{ weekday: 1, hour: 8 }, { weekday: 7, hour: 21 }]);
    assert.deepEqual(await hours.replaceBlockedHours(SONIDO, [{ weekday: 3, hour: 12 }]), [{ weekday: 3, hour: 12 }]);
    assert.deepEqual(await hours.replaceBlockedHours(SONIDO, []), []);
    assert.deepEqual(await hours.blockedHours('a0000000-0000-4000-8000-000000000002'), []);
  });

  it('si falla la inserció, no es perd l\'horari anterior (transacció)', async () => {
    await hours.replaceBlockedHours(SONIDO, [{ weekday: 2, hour: 9 }]);
    await assert.rejects(hours.replaceBlockedHours(SONIDO, [{ weekday: 9, hour: 9 }]), (err) => err.code === '23514');
    assert.deepEqual(await hours.blockedHours(SONIDO), [{ weekday: 2, hour: 9 }]);
  });

  it('una franja de 2 h no es pot triar si alguna de les seves hores està bloquejada (hora de Madrid)', async () => {
    const [customer] = await createCustomers(pool, 1, 'hours');
    // El 07/03/2033 és dilluns (weekday 1).
    const eventId = await createReadyCart(pool, customer, { productId: FOCO, day: '2033-03-07' });
    const capacity = async () => Object.fromEntries((await delivery.slots(eventId, '2033-03-07')).map((s) => [new Date(s.startsAt).toISOString(), s.hasCapacity]));
    const before = await capacity();
    const at = (hhmm) => new Date(`2033-03-07T${hhmm}:00+01:00`).toISOString();

    await hours.replaceBlockedHours(SONIDO, [{ weekday: 1, hour: 11 }]);
    const after = await capacity();
    // 11:00 cau dins de la franja 10:00–12:00, i no a les del costat.
    assert.equal(after[at('10:00')], false);
    assert.equal(after[at('08:00')], before[at('08:00')]);
    assert.equal(after[at('12:00')], before[at('12:00')]);

    // Un altre dia de la setmana (dimarts) no afecta el dilluns.
    await hours.replaceBlockedHours(SONIDO, [{ weekday: 2, hour: 10 }]);
    assert.deepEqual(await capacity(), before);
  });
});
