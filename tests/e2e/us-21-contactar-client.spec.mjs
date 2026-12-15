// US-21 · El repartidor truca o escriu al client des del servei que està fent. Una prova per criteri
// d'acceptació. La reserva (amb el lliurament en curs) i el telèfon del client es preparen amb SQL.
import { test, expect } from './fixtures.mjs';
import { createVerifiedCustomer } from './support/accounts.mjs';
import { eventDates } from './support/data.mjs';
import { canUseDatabase, sql } from './support/db.mjs';
import { createBooking, createRider, userId } from './support/states.mjs';

async function riderWithServiceInTransit(page, request, offset) {
  const customer = await createVerifiedCustomer(request);
  const rider = await createRider(request, page);
  const { day } = eventDates(offset);
  const booking = createBooking({ customerId: userId(customer.email), day, rider, serviceStatus: 'in_transit' });
  sql(`UPDATE addresses SET contact_phone = '+34600999888' WHERE id = (SELECT address_id FROM events WHERE id = '${booking.eventId}');`);
  return { day, booking, customer };
}

test.describe('US-21 · Contactar el client', () => {
  test.skip(!canUseDatabase, 'Necessita la base de dades del stack de proves');

  test('criteri 1 · al seu perfil segueix la comanda que entrega ara i té el botó «Contactar»', async ({ page, request }) => {
    const { day } = await riderWithServiceInTransit(page, request, 700 + test.info().parallelIndex);
    await page.goto(`/repartidor?dia=${day}`);
    const current = page.getByRole('listitem').filter({ hasText: 'En curso' });
    await expect(current.getByRole('link', { name: 'Contactar' })).toBeVisible();
  });

  test('criteri 2 · en clicar «Contactar» tria entre enviar un missatge o trucar', async ({ page, request, checkA11y }) => {
    const { day, customer } = await riderWithServiceInTransit(page, request, 710 + test.info().parallelIndex);
    await page.goto(`/repartidor?dia=${day}`);
    await page.getByRole('link', { name: 'Contactar' }).click();
    await expect(page.getByRole('heading', { name: customer.fullName })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Enviar mensaje' })).toHaveAttribute('href', 'sms:+34600999888');
    await expect(page.getByRole('link', { name: 'Llamar' })).toBeVisible();
    await checkA11y('contactar el client');
  });

  test('criteris 3 i 4 · «Llamar» obre la trucada del dispositiu i, en acabar, torna al perfil', async ({ page, request }) => {
    const { day } = await riderWithServiceInTransit(page, request, 720 + test.info().parallelIndex);
    await page.goto(`/repartidor?dia=${day}`);
    await page.getByRole('link', { name: 'Contactar' }).click();
    const call = page.getByRole('link', { name: 'Llamar' });
    await expect(call).toHaveAttribute('href', 'tel:+34600999888');
    // El navegador de proves no té telèfon: s'atura l'enllaç tel: i se simula que la trucada acaba
    // (la pàgina torna a estar visible).
    await call.evaluate((a) => a.addEventListener('click', (e) => e.preventDefault()));
    await call.click();
    await page.evaluate("window.dispatchEvent(new Event('focus'))");
    await expect(page).toHaveURL(/\/repartidor$/);
    await expect(page.getByRole('heading', { name: 'Mis servicios' })).toBeVisible();
  });
});
