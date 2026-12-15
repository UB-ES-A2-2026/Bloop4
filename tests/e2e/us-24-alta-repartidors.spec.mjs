// US-24 · El responsable d'operacions dona d'alta repartidors des del panell. Una prova per criteri
// d'acceptació, amb un compte verificat nou per a cada alta.
import { test, expect } from './fixtures.mjs';
import { createVerifiedCustomer, signIn } from './support/accounts.mjs';
import { SEED_PASSWORD } from './support/env.mjs';

const ADMIN = { email: 'admin@example.com', password: SEED_PASSWORD };
const DNI_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';
/** DNI vàlid i (pràcticament) únic per a la prova. */
function randomDni() {
  const number = Math.floor(10_000_000 + Math.random() * 89_999_999);
  return `${number}${DNI_LETTERS[number % 23]}`;
}

test.describe('US-24 · Alta de repartidors des del panell', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, ADMIN);
    await page.goto('/admin');
  });

  test('criteri 1 · sota la taula de serveis, el llistat de repartidors i el botó «Añadir repartidor»', async ({ page, checkA11y }) => {
    const services = page.getByRole('heading', { name: 'Servicios' });
    const riders = page.getByRole('heading', { name: 'Repartidores' });
    await expect(riders).toBeVisible();
    if (await services.count()) expect((await riders.boundingBox()).y).toBeGreaterThan((await services.boundingBox()).y);
    await expect(page.getByRole('cell', { name: 'rider@example.com' })).toBeVisible();
    const add = page.getByRole('link', { name: 'Añadir repartidor' });
    expect((await add.boundingBox()).y).toBeGreaterThan((await page.getByRole('cell', { name: 'rider@example.com' }).boundingBox()).y);
    await checkA11y('repartidors');
  });

  test('criteri 2 · qüestionari amb la informació bàsica i el botó «Añadir» a sota', async ({ page }) => {
    await page.getByRole('link', { name: 'Añadir repartidor' }).click();
    // A més dels camps del criteri, el correu del compte (el repartidor l'usa per iniciar sessió) i el vehicle.
    for (const label of ['Nombre completo *', 'Correo de su cuenta *', 'DNI o NIE *', 'Carnet de conducir *', 'Dirección actual *', 'Jornada estimada (horas/semana) *', 'Vehículo *', 'Comentarios adicionales (opcional)']) {
      await expect(page.getByLabel(label)).toBeVisible();
    }
    const add = page.getByRole('button', { name: 'Añadir' });
    expect((await add.boundingBox()).y).toBeGreaterThan((await page.getByLabel('Comentarios adicionales (opcional)').boundingBox()).y);
  });

  test('criteri 3 · si falta informació obligatòria, missatge vermell i es queda al qüestionari', async ({ page }) => {
    await page.getByRole('link', { name: 'Añadir repartidor' }).click();
    await page.getByLabel('Nombre completo *').fill('Sin Datos');
    await page.getByRole('button', { name: 'Añadir' }).click();
    const alert = page.getByRole('alert');
    await expect(alert).toHaveText('Falta información obligatoria');
    await expect(alert).toHaveClass(/form__error/);
    await expect(page).toHaveURL(/\/admin\/repartidores\/nuevo$/);
  });

  test('criteri 4 · amb tots els camps, missatge verd «Nuevo repartidor» i torna al panell', async ({ page, request }) => {
    const candidate = await createVerifiedCustomer(request);
    await page.getByRole('link', { name: 'Añadir repartidor' }).click();
    await page.getByLabel('Nombre completo *').fill(candidate.fullName);
    await page.getByLabel('Correo de su cuenta *').fill(candidate.email);
    await page.getByLabel('DNI o NIE *').fill(randomDni());
    await page.getByLabel('Carnet de conducir *').selectOption('B');
    await page.getByLabel('Dirección actual *').fill('Calle Mayor 1, 46001 Valencia');
    await page.getByLabel('Jornada estimada (horas/semana) *').fill('30');
    await page.getByLabel('Vehículo *').selectOption('van');
    await page.getByRole('button', { name: 'Añadir' }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('status')).toHaveText(new RegExp(`^¡Nuevo repartidor "${candidate.fullName}", "[0-9a-f-]{36}" añadido!$`));
    await expect(page.getByRole('cell', { name: candidate.email })).toBeVisible();
  });
});
