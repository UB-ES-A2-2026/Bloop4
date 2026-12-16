// US-22 · El responsable d'operacions assigna i reassigna els serveis als repartidors. Una prova per
// criteri d'acceptació. Cada prova fa servir una reserva i un repartidor nous (preparats amb SQL).
import { test, expect } from './fixtures.mjs';
import { createVerifiedCustomer, signIn } from './support/accounts.mjs';
import { eventDates } from './support/data.mjs';
import { canUseDatabase } from './support/db.mjs';
import { SEED_PASSWORD } from './support/env.mjs';
import { createBooking, createRider, uniquePostalCode, userId } from './support/states.mjs';

const ADMIN = { email: 'admin@example.com', password: SEED_PASSWORD };

/** Reserva confirmada amb els serveis sense repartidor, un repartidor lliure i l'administrador connectat. */
async function prepare(page, request, offset) {
  const customer = await createVerifiedCustomer(request);
  const booking = createBooking({ customerId: userId(customer.email), day: eventDates(offset).day, postalCode: uniquePostalCode(offset) });
  const rider = await createRider(request, null);
  await signIn(page, ADMIN);
  return { booking, rider };
}
const serviceRow = (page, booking) => page.getByRole('row').filter({ hasText: booking.bookingNumber }).filter({ hasText: 'Entrega' });

test.describe('US-22 · Assignar serveis als repartidors', () => {
  test.skip(!canUseDatabase, 'Necessita la base de dades del stack de proves');

  test('criteri 1 · llistat de serveis; els sense repartidor en taronja amb el botó verd «Asignar»', async ({ page, request, checkA11y }) => {
    const { booking } = await prepare(page, request, 800 + test.info().parallelIndex);
    await page.goto('/admin');
    const row = serviceRow(page, booking);
    await expect(row.getByText('Sin asignar')).toBeVisible();
    await expect(row.getByRole('link', { name: /^Asignar el servicio/ })).toHaveCSS('background-color', 'rgb(6, 118, 71)');
    await expect(row.locator('td').first()).toHaveCSS('background-color', 'rgb(255, 246, 237)');
    await checkA11y('panell d\'administració');
  });

  test('criteri 2 · «Asignar» porta als repartidors lliures i no lliures, cadascun amb el seu botó', async ({ page, request }) => {
    const { booking, rider } = await prepare(page, request, 810 + test.info().parallelIndex);
    await page.goto('/admin');
    await serviceRow(page, booking).getByRole('link', { name: /^Asignar el servicio/ }).click();
    await expect(page.getByRole('heading', { name: 'Repartidores libres' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Repartidores no libres' })).toBeVisible();
    await expect(page.getByRole('button', { name: `Asignar a ${rider.fullName}` })).toBeEnabled();
  });

  test('criteris 3 i 4 · el triat es marca en verd, «Aceptar» blau i en tornar al panell el missatge verd', async ({ page, request }) => {
    const { booking, rider } = await prepare(page, request, 820 + test.info().parallelIndex);
    await page.goto(`/admin/servicios/${booking.services.delivery}/asignar`);
    await page.getByRole('button', { name: `Asignar a ${rider.fullName}` }).click();
    await expect(page.getByRole('row').filter({ hasText: rider.fullName }).locator('td').first()).toHaveCSS('background-color', 'rgb(209, 250, 223)');
    const accept = page.getByRole('button', { name: 'Aceptar' });
    await expect(accept).toHaveCSS('background-color', 'rgb(29, 78, 216)');
    await accept.click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('status')).toHaveText(
      `Servicio id: ${booking.services.delivery.slice(0, 8)} asignado al repartidor id: ${rider.id.slice(0, 8)}`,
    );
    await expect(serviceRow(page, booking)).toContainText(rider.fullName);
  });
});
