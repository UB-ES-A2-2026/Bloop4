// US-23 · El responsable d'operacions veu i resol les incidències des d'un panell. Una prova per criteri
// d'acceptació. Les incidències es preparen amb SQL sobre un lliurament nou.
import { test, expect } from './fixtures.mjs';
import { createVerifiedCustomer, signIn } from './support/accounts.mjs';
import { eventDates } from './support/data.mjs';
import { canUseDatabase, sql } from './support/db.mjs';
import { SEED_PASSWORD } from './support/env.mjs';
import { createBooking, createRider, userId } from './support/states.mjs';

const ADMIN = { email: 'admin@example.com', password: SEED_PASSWORD };

/** Lliurament amb una incidència de cada urgència; retorna els ids (alta, mitjana, baixa). */
async function incidents(page, request, offset) {
  const customer = await createVerifiedCustomer(request);
  const rider = await createRider(request, null);
  const booking = createBooking({ customerId: userId(customer.email), day: eventDates(offset).day, rider, serviceStatus: 'in_transit' });
  const ids = {};
  for (const [kind, urgency] of [['other', 'low'], ['customer_absent', 'medium'], ['damaged', 'high']]) {
    ids[urgency] = sql(`INSERT INTO incidents (delivery_id, kind, description) VALUES ('${booking.services.delivery}', '${kind}', 'Prova E2E ${kind}') RETURNING id`)[0][0];
  }
  await signIn(page, ADMIN);
  return ids;
}
const rowOf = (page, id) => page.getByRole('row').filter({ hasText: id.slice(0, 8) });

test.describe('US-23 · Panell d\'incidències', () => {
  test.skip(!canUseDatabase, 'Necessita la base de dades del stack de proves');

  test('criteri 1 · des de la pàgina d\'administrador, la pestanya d\'incidències a dalt a la dreta', async ({ page }) => {
    await signIn(page, ADMIN);
    await page.goto('/admin');
    const tab = page.getByRole('navigation', { name: 'Secciones del panel' }).getByRole('link', { name: 'Incidencias' });
    const box = await tab.boundingBox();
    expect(box.x).toBeGreaterThan(page.viewportSize().width / 2);
    await tab.click();
    await expect(page.getByRole('heading', { level: 1, name: 'Incidencias' })).toBeVisible();
  });

  test('criteri 2 · taula de les incidències ordenades per nivell d\'urgència', async ({ page, request, checkA11y }) => {
    const ids = await incidents(page, request, 900 + test.info().parallelIndex);
    await page.goto('/admin/incidencias');
    const rows = page.getByRole('row');
    const index = async (id) => (await rows.allTextContents()).findIndex((text) => text.includes(id.slice(0, 8)));
    await expect(rowOf(page, ids.high)).toContainText('Alta');
    const [high, medium, low] = [await index(ids.high), await index(ids.medium), await index(ids.low)];
    expect(high).toBeLessThan(medium);
    expect(medium).toBeLessThan(low);
    await checkA11y('panell d\'incidències');
  });

  test('criteris 3 i 4 · cada incidència té el seu «Resolver» i en resoldre-la surt l\'avís verd centrat a baix', async ({ page, request }) => {
    const ids = await incidents(page, request, 910 + test.info().parallelIndex);
    await page.goto('/admin/incidencias');
    for (const id of Object.values(ids)) await expect(rowOf(page, id).getByRole('button', { name: /^Resolver/ })).toBeVisible();
    await rowOf(page, ids.medium).getByRole('button', { name: /^Resolver/ }).click();
    const callout = page.getByRole('status');
    await expect(callout).toHaveText(`Incidencia id: ${ids.medium.slice(0, 8)} desbloqueada`);
    await expect(callout).toHaveCSS('background-color', 'rgb(6, 118, 71)');
    const box = await callout.boundingBox();
    const width = page.viewportSize().width;
    expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(2);
    await expect(rowOf(page, ids.medium)).toHaveCount(0);
    expect(sql(`SELECT status FROM incidents WHERE id = '${ids.medium}'`)[0][0]).toBe('resolved');
  });
});
