// US-20 · Valoració mitjana d'una empresa arrendadora al seu perfil públic. Una prova per criteri
// d'acceptació, sense sessió (el perfil és públic) i amb les valoracions dels seeds.
import { test, expect } from './fixtures.mjs';

test.describe('US-20 · Perfil públic de l\'empresa', () => {
  test('criteri 1 · des de la pàgina inicial, el client entra a un producte clicant-lo al catàleg', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: /Altavoz activo 12" 1300 W/ }).first().click();
    await expect(page.getByRole('heading', { level: 1, name: 'Altavoz activo 12" 1300 W' })).toBeVisible();
  });

  test('criteri 2 · a la fitxa veu, sota el nom del producte, el nom de l\'empresa arrendadora', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: /Altavoz activo 12" 1300 W/ }).first().click();
    const title = page.getByRole('heading', { level: 1 });
    const seller = page.getByRole('link', { name: 'Sonido Levante S.L.' });
    await expect(seller).toBeVisible();
    expect((await seller.boundingBox()).y).toBeGreaterThan((await title.boundingBox()).y);
  });

  test('criteri 3 · el nom porta al perfil públic amb la mitjana de les valoracions dels seus productes', async ({ page, request, checkA11y }) => {
    await page.goto('/');
    await page.getByRole('link', { name: /Altavoz activo 12" 1300 W/ }).first().click();
    await page.getByRole('link', { name: 'Sonido Levante S.L.' }).click();
    await expect(page).toHaveURL(/\/empresas\/[0-9a-f-]{36}$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Sonido Levante S.L.' })).toBeVisible();
    // La mitjana que mostra és la de l'API: totes les valoracions visibles dels seus productes.
    const id = page.url().split('/').pop();
    const { data } = await (await request.get(`/api/sellers/${id}`)).json();
    const average = Number(data.rating.average).toLocaleString('es-ES', { minimumFractionDigits: 1 });
    await expect(page.getByLabel(`Valoración media de la empresa: ${average} de 5 (${data.rating.count} valoraciones)`)).toBeVisible();
    await expect(page.getByText(data.description)).toBeVisible();
    await checkA11y('perfil de l\'empresa');
  });
});
