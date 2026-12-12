// US-19 · Reserves del venedor contra PostgreSQL: només les confirmades amb material seu, només les
// seves línies, i una sola resposta per venedor (acceptar o cancel·lar amb motiu).
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createPool } from '../src/db.js';
import { createSellerBookingRepository } from '../src/repositories/sellerBookingRepository.js';
import { cleanup, confirmBooking, createCustomers, createReadyCart } from '../test-support/bookingFixtures.js';

const SONIDO = 'a0000000-0000-4000-8000-000000000001';
const TURIA = 'a0000000-0000-4000-8000-000000000002';
const ALTAVOZ = 'd0000000-0000-4000-8000-000000000001';
const SILLA = 'd0000000-0000-4000-8000-000000000009';
const SONIDO_USER = 'b0000000-0000-4000-8000-000000000002';
const skip = !process.env.DATABASE_URL && 'sense DATABASE_URL';

describe('US-19 · sellerBookingRepository (PostgreSQL)', { skip }, () => {
  const pool = skip ? null : createPool();
  const repo = skip ? null : createSellerBookingRepository(pool);

  async function reset() {
    await pool.query(
      "DELETE FROM seller_booking_responses WHERE event_id IN (SELECT e.id FROM events e JOIN users u ON u.id = e.customer_id WHERE u.email LIKE '%@test.invalid')",
    );
    await cleanup(pool);
  }
  /** Reserva confirmada amb un altaveu (Sonido) i dues cadires (Mobiliario). */
  async function booking(day) {
    const [customer] = await createCustomers(pool, 1, 'sbook');
    const eventId = await createReadyCart(pool, customer, { productId: ALTAVOZ, quantity: 2, day });
    await pool.query('INSERT INTO event_items (event_id, product_id, quantity, daily_price, currency) VALUES ($1, $2, 2, 3.50, $3)', [eventId, SILLA, 'EUR']);
    return { eventId, customer };
  }

  before(async () => { if (pool) await reset(); });
  after(async () => {
    if (!pool) return;
    await reset();
    await pool.end();
  });

  it('el venedor només veu les reserves confirmades amb material seu, i només les seves línies', async () => {
    const { eventId, customer } = await booking('2033-05-02');
    assert.equal(await repo.find(eventId, SONIDO), null, 'una cistella encara no és una reserva');
    await confirmBooking(pool, eventId);

    const mine = await repo.find(eventId, SONIDO);
    assert.equal(mine.status, 'confirmed');
    assert.match(mine.bookingNumber, /^B4-\d{4}-\d{6,}$/);
    assert.deepEqual(mine.items.map((i) => [i.name, i.quantity]), [['Altavoz activo 12" 1300 W', 2]]);
    assert.ok(mine.deliveryAt && mine.pickupAt);
    assert.equal(mine.response, null);
    assert.deepEqual((await repo.find(eventId, TURIA)).items.map((i) => i.name), ['Silla Tiffany blanca']);
    assert.ok((await repo.list(SONIDO)).some((b) => b.id === eventId));
    assert.equal(await repo.customerOf(eventId), customer);
    assert.equal(await repo.customerOf('f0000000-0000-4000-8000-000000000999'), null);
  });

  it('acceptar desa la resposta; tornar a respondre → 409 ALREADY_RESPONDED', async () => {
    const { eventId } = await booking('2033-05-03');
    await confirmBooking(pool, eventId);
    const accepted = await repo.respond(eventId, SONIDO, SONIDO_USER, { decision: 'accepted' });
    assert.equal(accepted.response.decision, 'accepted');
    await assert.rejects(repo.respond(eventId, SONIDO, SONIDO_USER, { decision: 'rejected', reason: 'Ja no' }), (err) => err.details?.reason === 'ALREADY_RESPONDED');
    // L'altre venedor de la reserva encara hi pot respondre.
    const rejected = await repo.respond(eventId, TURIA, SONIDO_USER, { decision: 'rejected', reason: 'No tenemos sillas ese día' });
    assert.deepEqual([rejected.response.decision, rejected.response.reason], ['rejected', 'No tenemos sillas ese día']);
  });

  it('una reserva que no és seva → 404; una de finalitzada ja no es pot modificar → 409', async () => {
    const { eventId } = await booking('2033-05-04');
    await assert.rejects(repo.respond(eventId, SONIDO, SONIDO_USER, { decision: 'accepted' }), (err) => err.status === 404);
    await confirmBooking(pool, eventId);
    await pool.query("UPDATE events SET status = 'completed' WHERE id = $1", [eventId]);
    await assert.rejects(repo.respond(eventId, SONIDO, SONIDO_USER, { decision: 'accepted' }), (err) => err.details?.reason === 'NOT_CONFIRMED');
  });

  it('la BD exigeix el motiu per cancel·lar (i no en vol per acceptar)', async () => {
    const { eventId } = await booking('2033-05-05');
    await confirmBooking(pool, eventId);
    const insert = (decision, reason) =>
      pool.query('INSERT INTO seller_booking_responses (event_id, seller_id, decision, reason, responded_by) VALUES ($1, $2, $3, $4, $5)', [eventId, SONIDO, decision, reason, SONIDO_USER]);
    await assert.rejects(insert('rejected', null), (err) => err.code === '23514');
    await assert.rejects(insert('accepted', 'motiu'), (err) => err.code === '23514');
  });
});
