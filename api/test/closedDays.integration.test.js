// US-18 · Dies tancats contra PostgreSQL: desar-los sense tocar els passats, i que la disponibilitat
// i el calendari dels productes del venedor els tinguin en compte.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createPool } from '../src/db.js';
import { createClosedDaysRepository } from '../src/repositories/closedDaysRepository.js';
import { createAvailabilityRepository } from '../src/repositories/availabilityRepository.js';

const TURIA = 'a0000000-0000-4000-8000-000000000002';
const SILLA = 'd0000000-0000-4000-8000-000000000009'; // producte de Mobiliario
const ALTAVOZ = 'd0000000-0000-4000-8000-000000000001'; // producte de Sonido
const skip = !process.env.DATABASE_URL && 'sense DATABASE_URL';

describe('US-18 · closedDaysRepository i disponibilitat (PostgreSQL)', { skip }, () => {
  const pool = skip ? null : createPool();
  const closed = skip ? null : createClosedDaysRepository(pool);
  const availability = skip ? null : createAvailabilityRepository(pool);
  const reset = () => pool.query('DELETE FROM seller_closed_days WHERE seller_id = $1', [TURIA]);
  // Els dies tancats dels seeds es tornen a deixar com estaven en acabar.
  let seeded = [];

  before(async () => {
    if (!pool) return;
    seeded = await closed.list(TURIA);
    await reset();
  });
  after(async () => {
    if (!pool) return;
    await reset();
    await pool.query('INSERT INTO seller_closed_days (seller_id, day) SELECT $1, unnest($2::date[])', [TURIA, seeded]);
    await pool.end();
  });

  it('substitueix els dies d\'avui en endavant i deixa els passats com estaven', async () => {
    await pool.query("INSERT INTO seller_closed_days (seller_id, day) VALUES ($1, '2020-01-01')", [TURIA]);
    assert.deepEqual(await closed.replaceUpcoming(TURIA, ['2031-12-25', '2031-12-24']), ['2020-01-01', '2031-12-24', '2031-12-25']);
    assert.deepEqual(await closed.replaceUpcoming(TURIA, ['2031-12-31', '2019-05-05']), ['2020-01-01', '2031-12-31']);
    assert.deepEqual(await closed.replaceUpcoming(TURIA, []), ['2020-01-01']);
    assert.deepEqual(await closed.list('a0000000-0000-4000-8000-000000000001'), []);
  });

  it('un lloguer que toca un dia tancat no té cap unitat lliure; el dia abans i el de després, sí', async () => {
    const check = (from, to) => availability.check(SILLA, { from: new Date(from), to: new Date(to) });
    const before = await check('2031-12-24T10:00:00+01:00', '2031-12-24T20:00:00+01:00');
    assert.ok(before.availableUnits > 0);

    await closed.replaceUpcoming(TURIA, ['2031-12-25']);
    assert.equal((await check('2031-12-25T10:00:00+01:00', '2031-12-25T20:00:00+01:00')).availableUnits, 0);
    // De dia 24 a dia 26: toca el 25.
    assert.equal((await check('2031-12-24T18:00:00+01:00', '2031-12-26T12:00:00+01:00')).availableUnits, 0);
    // Valors límit en hora de Madrid: acaba just quan comença el 25 / comença just quan acaba.
    assert.equal((await check('2031-12-24T10:00:00+01:00', '2031-12-25T00:00:00+01:00')).availableUnits, before.availableUnits);
    assert.equal((await check('2031-12-26T00:00:00+01:00', '2031-12-26T10:00:00+01:00')).availableUnits, before.availableUnits);
    // La resta de dades no canvien i un altre venedor no en queda afectat.
    const shape = await check('2031-12-25T10:00:00+01:00', '2031-12-25T20:00:00+01:00');
    assert.deepEqual(Object.keys(shape).sort(), ['availableUnits', 'billableDays', 'currency', 'totalPrice', 'totalUnits']);
    assert.ok((await availability.check(ALTAVOZ, { from: new Date('2031-12-25T10:00:00+01:00'), to: new Date('2031-12-25T20:00:00+01:00') })).availableUnits > 0);
  });

  it('el calendari del producte marca els dies tancats com a no disponibles', async () => {
    await closed.replaceUpcoming(TURIA, ['2031-12-25', '2031-12-31']);
    const days = await availability.unavailableDays(SILLA, '2031-12');
    assert.ok(days.includes('2031-12-25') && days.includes('2031-12-31'));
    assert.equal(days.includes('2031-12-24'), false);
    assert.equal((await availability.unavailableDays(ALTAVOZ, '2031-12')).includes('2031-12-25'), false);
  });
});
