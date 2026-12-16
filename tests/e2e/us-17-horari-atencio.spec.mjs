// US-17 · Horari d'atenció del venedor. Una prova per criteri d'acceptació, amb un venedor nou (així no
// canvia l'horari dels venedors dels seeds que fan servir les altres proves).
import { test, expect } from './fixtures.mjs';
import { createVerifiedCustomer, signIn } from './support/accounts.mjs';

/** Client nou que es fa venedor, amb la sessió iniciada a `page`. */
async function newSeller(page, request) {
  const seller = await createVerifiedCustomer(request);
  await signIn(page, seller);
  const res = await page.request.post('/api/auth/become-seller', { data: { legalName: `Horarios ${seller.fullName}`, city: 'Valencia' } });
  expect(res.ok(), 'el client es fa venedor').toBeTruthy();
  return seller;
}

test.describe('US-17 · Horari d\'atenció del venedor', () => {
  test.beforeEach(async ({ page, request }) => {
    await newSeller(page, request);
    await page.goto('/vendedor');
  });

  test('criteri 1 · el venedor veu el botó de limitar horaris des del seu perfil', async ({ page }) => {
    await expect(page.getByRole('link', { name: 'Limitar horarios de atención' })).toBeVisible();
  });

  test('criteri 2 · calendari general de dilluns a diumenge amb franges d\'una hora', async ({ page, checkA11y }) => {
    await page.getByRole('link', { name: 'Limitar horarios de atención' }).click();
    await expect(page.getByRole('heading', { name: 'Horario de atención' })).toBeVisible();
    await expect(page.getByRole('columnheader')).toHaveText(['Hora', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']);
    await expect(page.getByRole('rowheader').first()).toHaveText('08:00');
    await expect(page.getByRole('rowheader').last()).toHaveText('21:00');
    await checkA11y('horari d\'atenció');
  });

  test('criteris 3 i 4 · pot seleccionar franges de qualsevol dia i es marquen en vermell', async ({ page }) => {
    await page.getByRole('link', { name: 'Limitar horarios de atención' }).click();
    for (const name of ['lunes 10:00–11:00', 'sábado 20:00–21:00']) {
      await page.getByRole('button', { name, exact: true }).click();
      const slot = page.getByRole('button', { name: `${name}, bloqueada`, exact: true });
      await expect(slot).toHaveAttribute('aria-pressed', 'true');
      await expect(slot).toHaveCSS('background-color', 'rgb(217, 45, 32)');
    }
  });

  test('criteri 5 · en acceptar els canvis surt el missatge verd amb les hores i els dies limitats', async ({ page }) => {
    await page.getByRole('link', { name: 'Limitar horarios de atención' }).click();
    await page.getByRole('button', { name: 'lunes 10:00–11:00', exact: true }).click();
    await page.getByRole('button', { name: 'lunes 11:00–12:00', exact: true }).click();
    const accept = page.getByRole('button', { name: 'Aceptar cambios' });
    // Abaix a la dreta.
    const box = await accept.boundingBox();
    expect(box.x + box.width).toBeGreaterThan((page.viewportSize().width / 2));
    await accept.click();
    const message = page.getByRole('status');
    await expect(message).toContainText('¡Horario de atención modificado!');
    await expect(message).toContainText('10:00–12:00 el lunes');
    // Queda desat: en tornar-hi, les hores segueixen marcades.
    await page.reload();
    await expect(page.getByRole('button', { name: 'lunes 10:00–11:00, bloqueada' })).toHaveAttribute('aria-pressed', 'true');
  });
});
