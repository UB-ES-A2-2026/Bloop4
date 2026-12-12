// US-21 · Contacte del client contra PostgreSQL: el telèfon es desa amb l'adreça del lliurament i
// només el veu el rider que té el servei assignat.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createPool } from '../src/db.js';
import { createRiderContactRepository } from '../src/repositories/riderContactRepository.js';
import { createDeliveryRepository } from '../src/repositories/deliveryRepository.js';
import { assignServices, cleanup, confirmBooking, createCustomers, createReadyCart, createRiders } from '../test-support/bookingFixtures.js';

const SEED_RIDER = 'b0000000-0000-4000-8000-000000000004';
const SONIDO_DELIVERY = 'd2000000-0000-4000-8000-000000000001';
const ALTAVOZ = 'd0000000-0000-4000-8000-000000000001';
const skip = !process.env.DATABASE_URL && 'sense DATABASE_URL';

describe('US-21 · riderContactRepository i telèfon del lliurament (PostgreSQL)', { skip }, () => {
  const pool = skip ? null : createPool();
  const contacts = skip ? null : createRiderContactRepository(pool);
  const delivery = skip ? null : createDeliveryRepository(pool);

  before(async () => { if (pool) await cleanup(pool); });
  after(async () => {
    if (!pool) return;
    await cleanup(pool);
    await pool.end();
  });

  it('el rider dels seeds veu el telèfon del client del seu servei', async () => {
    const contact = await contacts.forRider(SONIDO_DELIVERY, SEED_RIDER);
    assert.deepEqual(contact, { serviceId: SONIDO_DELIVERY, status: 'assigned', customer: { fullName: 'Laura Cliente' }, phone: '+34600111222' });
  });

  it('un altre rider no el veu (null)', async () => {
    const [other] = await createRiders(pool, 1, 'van');
    assert.equal(await contacts.forRider(SONIDO_DELIVERY, other), null);
    assert.equal(await contacts.forRider('d2000000-0000-4000-8000-000000000999', SEED_RIDER), null);
  });

  it('el telèfon que el client deixa amb el lliurament arriba al rider; sense telèfon, null', async () => {
    const [customer] = await createCustomers(pool, 1, 'phone');
    const eventId = await createReadyCart(pool, customer, { productId: ALTAVOZ, day: '2033-06-06' });
    const window = (from, to) => ({ startsAt: new Date(from), endsAt: new Date(to) });
    await delivery.saveDelivery(eventId, customer, {
      address: { street: 'Calle Teléfono 1', postalCode: '46001', city: 'Valencia', accessInstructions: null, contactPhone: '+34611222333' },
      deliveryWindow: window('2033-06-06T08:00:00+02:00', '2033-06-06T10:00:00+02:00'),
      pickupWindow: window('2033-06-07T10:00:00+02:00', '2033-06-07T12:00:00+02:00'),
    });
    assert.equal((await delivery.getDelivery(eventId)).address.contactPhone, '+34611222333');
    await confirmBooking(pool, eventId);
    const [riderId] = await createRiders(pool, 1, 'van');
    const { delivery: serviceId } = await assignServices(pool, eventId, riderId);
    assert.equal((await contacts.forRider(serviceId, riderId)).phone, '+34611222333');

    await pool.query('UPDATE addresses SET contact_phone = NULL WHERE id = (SELECT address_id FROM events WHERE id = $1)', [eventId]);
    assert.equal((await contacts.forRider(serviceId, riderId)).phone, null);
  });

  it('la BD rebutja un telèfon mal format', async () => {
    const [customer] = await createCustomers(pool, 1, 'phone');
    await assert.rejects(
      pool.query("INSERT INTO addresses (user_id, street, postal_code, city, contact_phone) VALUES ($1, 'C', '46001', 'Valencia', '600 111 222')", [customer]),
      (err) => err.code === '23514',
    );
  });
});
