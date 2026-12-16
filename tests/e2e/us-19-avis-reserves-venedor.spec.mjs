// US-19 · Avís dins l'aplicació quan entra una reserva dels productes del venedor. Una prova per criteri
// d'acceptació. La reserva es prepara amb SQL i l'avís, com el que crea l'API quan es confirma una reserva
// (el gestor de `bookingConfirmed` es prova a api/test/sellerBookings.test.js).
import { test, expect } from './fixtures.mjs';
import { SEED_SELLER, createVerifiedCustomer, signIn } from './support/accounts.mjs';
import { eventDates } from './support/data.mjs';
import { canUseDatabase, literal, sql } from './support/db.mjs';
import { PRODUCTS, createBooking, userId } from './support/states.mjs';

/** Reserva confirmada amb cadires de Mobiliario i l'avís a la campaneta del venedor. */
async function newBookingWithNotice(request, offset) {
  const customer = await createVerifiedCustomer(request);
  const booking = createBooking({ customerId: userId(customer.email), day: eventDates(offset).day, items: [{ product: PRODUCTS.silla, quantity: 4 }] });
  sql(`INSERT INTO notifications (user_id, kind, title, body, link) VALUES
       ('${userId(SEED_SELLER.email)}', 'new_booking', ${literal(`Nueva reserva ${booking.bookingNumber}`)},
        'Material reservado: 4 × Silla Tiffany blanca', '/vendedor/reservas/${booking.eventId}');`);
  return booking;
}

test.describe('US-19 · Avís de reserves al venedor', () => {
  test.skip(!canUseDatabase, 'Necessita la base de dades del stack de proves');

  test.beforeEach(async ({ page }) => {
    await signIn(page, SEED_SELLER);
  });

  test('criteris 1 i 2 · avís a la campaneta i, en clicar-la, la reserva amb els productes', async ({ page, request }) => {
    const booking = await newBookingWithNotice(request, 600 + test.info().parallelIndex);
    await page.goto('/');
    const bell = page.getByRole('button', { name: /^Avisos/ });
    await expect(bell.getByLabel(/sin leer/)).toBeVisible();
    await bell.click();
    const notice = page.getByRole('region', { name: 'Avisos' }).getByRole('link', { name: new RegExp(`Nueva reserva ${booking.bookingNumber}`) });
    await expect(notice).toContainText('4 × Silla Tiffany blanca');
  });

  test('criteris 3 i 4 · l\'avís porta a la reserva, amb «Cancelar» vermell a l\'esquerra i «Aceptar» a la dreta', async ({ page, request, checkA11y }) => {
    const booking = await newBookingWithNotice(request, 610 + test.info().parallelIndex);
    await page.goto('/');
    await page.getByRole('button', { name: /^Avisos/ }).click();
    await page.getByRole('link', { name: new RegExp(`Nueva reserva ${booking.bookingNumber}`) }).click();
    await expect(page).toHaveURL(new RegExp(`/vendedor/reservas/${booking.eventId}$`));
    await expect(page.getByRole('heading', { name: `Reserva ${booking.bookingNumber}` })).toBeVisible();
    await expect(page.getByText('4 × Silla Tiffany blanca')).toBeVisible();
    const cancel = page.getByRole('link', { name: 'Cancelar' });
    const accept = page.getByRole('button', { name: 'Aceptar' });
    await expect(cancel).toHaveCSS('background-color', 'rgb(217, 45, 32)');
    expect((await cancel.boundingBox()).x).toBeLessThan((await accept.boundingBox()).x);
    await checkA11y('reserva del venedor');
  });

  test('criteri 5 · «Aceptar» porta al perfil, on surt la reserva nova amb el seu producte', async ({ page, request }) => {
    const booking = await newBookingWithNotice(request, 620 + test.info().parallelIndex);
    await page.goto(`/vendedor/reservas/${booking.eventId}`);
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect(page).toHaveURL(/\/vendedor$/);
    const item = page.getByRole('listitem').filter({ has: page.getByRole('link', { name: `Reserva ${booking.bookingNumber}` }) });
    await expect(item).toContainText('4 × Silla Tiffany blanca');
    await expect(item).toContainText('Aceptada');
  });

  test('criteris 6 i 7 · «Cancelar» demana el motiu amb un únic botó «Continuar» i torna a la pàgina principal', async ({ page, request }) => {
    const booking = await newBookingWithNotice(request, 630 + test.info().parallelIndex);
    await page.goto(`/vendedor/reservas/${booking.eventId}`);
    await page.getByRole('link', { name: 'Cancelar' }).click();
    await expect(page.locator('main').getByRole('button')).toHaveText(['Continuar']);
    await page.getByLabel('¿Por qué cancelas la reserva de tu producto?').fill('No tenemos sillas suficientes ese día');
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page).toHaveURL(/\/$/);
    const [[decision, reason]] = sql(`SELECT decision, reason FROM seller_booking_responses WHERE event_id = '${booking.eventId}'`);
    expect([decision, reason]).toEqual(['rejected', 'No tenemos sillas suficientes ese día']);
  });
});
