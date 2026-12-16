// US-18 · Dies tancats (festius i vacances) del venedor. Una prova per criteri d'acceptació, amb un
// venedor nou per no tocar els dies dels venedors dels seeds.
import { test, expect } from './fixtures.mjs';
import { createVerifiedCustomer, signIn } from './support/accounts.mjs';

const pad = (n) => String(n).padStart(2, '0');
/** Dia 15 del mes que ve: 'AAAA-MM-DD' i '15/MM/AAAA'. */
function nextMonth15() {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + 1, 15);
  const label = `15/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  // Nom accessible del botó del dia: «15 · 15/MM/AAAA».
  return { iso: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-15`, label, name: `15 · ${label}` };
}

test.describe('US-18 · Dies tancats del venedor', () => {
  test.beforeEach(async ({ page, request }) => {
    const seller = await createVerifiedCustomer(request);
    await signIn(page, seller);
    const res = await page.request.post('/api/auth/become-seller', { data: { legalName: `Vacaciones ${seller.fullName}`, city: 'Valencia' } });
    expect(res.ok()).toBeTruthy();
    await page.goto('/vendedor');
  });

  test('criteri 1 · el venedor veu el botó «Marcar vacaciones» al seu perfil', async ({ page }) => {
    await expect(page.getByRole('link', { name: 'Marcar vacaciones' })).toBeVisible();
  });

  test('criteri 2 · calendari del mes actual, es mou per mesos i anys i veu en vermell els festius ja marcats', async ({ page, checkA11y }) => {
    const day = nextMonth15();
    await page.request.put('/api/seller/closed-days', { data: { days: [day.iso] } });
    await page.getByRole('link', { name: 'Marcar vacaciones' }).click();
    const month = page.getByRole('heading', { level: 2 });
    const current = await month.textContent();
    await page.getByRole('button', { name: 'Mes siguiente' }).click();
    await expect(page.getByRole('button', { name: `${day.name}, cerrado` })).toHaveCSS('background-color', 'rgb(217, 45, 32)');
    await page.getByRole('button', { name: 'Año siguiente' }).click();
    await page.getByRole('button', { name: 'Año anterior' }).click();
    await page.getByRole('button', { name: 'Mes anterior' }).click();
    await expect(month).toHaveText(current);
    await checkA11y('dies tancats');
  });

  test('criteri 3 · en clicar un dia es marca en vermell i surt el botó blau «Aceptar» a baix a la dreta', async ({ page }) => {
    const day = nextMonth15();
    await page.getByRole('link', { name: 'Marcar vacaciones' }).click();
    await page.getByRole('button', { name: 'Mes siguiente' }).click();
    await expect(page.getByRole('button', { name: 'Aceptar' })).toHaveCount(0);
    await page.getByRole('button', { name: day.name, exact: true }).click();
    await expect(page.getByRole('button', { name: `${day.name}, cerrado` })).toHaveAttribute('aria-pressed', 'true');
    const accept = page.getByRole('button', { name: 'Aceptar' });
    await expect(accept).toHaveCSS('background-color', 'rgb(29, 78, 216)');
  });

  test('criteri 4 · en acceptar surt el missatge verd amb els dies que no es podrà reservar', async ({ page }) => {
    const day = nextMonth15();
    await page.getByRole('link', { name: 'Marcar vacaciones' }).click();
    await page.getByRole('button', { name: 'Mes siguiente' }).click();
    await page.getByRole('button', { name: day.name, exact: true }).click();
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect(page.getByRole('status')).toHaveText(`¡Horario de asistencia modificado! Este día no se podrá reservar tu producto: ${day.label}.`);
  });
});
