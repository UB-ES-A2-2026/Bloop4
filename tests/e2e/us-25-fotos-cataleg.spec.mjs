// US-25 · Fotos reals al catàleg. Una prova per criteri d'acceptació. Els productes dels seeds tenen
// tots foto; els del venedor es creen nous a cada prova (amb el venedor dels seeds, que està verificat).
import { test, expect } from './fixtures.mjs';
import { SEED_SELLER, signIn } from './support/accounts.mjs';
import { pngImage } from './support/data.mjs';
import { canUseDatabase, literal, sql } from './support/db.mjs';

const JAIMA = { id: 'd0000000-0000-4000-8000-000000000014', name: 'Carpa jaima 5x5 m', photo: '/images/products/carpa-jaima.svg' };
const ALTAVOZ = { id: 'd0000000-0000-4000-8000-000000000001', name: 'Altavoz activo 12" 1300 W', photo: '/images/products/altavoz-activo-12.svg' };
const NO_PHOTO = "Este producto está publicado pero no tiene ninguna foto. Añade al menos una en «Fotos» para poder guardar los cambios.";

/** Esborrany nou del venedor dels seeds (cadires), desat i obert al formulari. */
async function newDraft(page, form, label) {
  const name = `${label} E2E ${Date.now().toString(36)}${test.info().parallelIndex}`;
  await signIn(page, SEED_SELLER);
  await form.gotoNew();
  await form.fill({
    category: 'Sillas',
    Nombre: name,
    'Precio por día (€)': '3.50',
    Unidades: '2',
    'Peso (kg)': '4',
    'Largo (cm)': '45',
    'Ancho (cm)': '45',
    'Alto (cm)': '80',
  });
  await form.saveDraft.click();
  await expect(form.statusBadge).toHaveText('Borrador');
  return name;
}

test.describe('US-25 · Fotos reals al catàleg', () => {
  test('criteri 1 · tots els productes del catàleg mostren la seva foto a la targeta', async ({ catalogPage, checkA11y }) => {
    await catalogPage.goto();
    const cards = catalogPage.products;
    const total = await cards.count();
    expect(total).toBeGreaterThanOrEqual(15);
    await expect(cards.locator('img')).toHaveCount(total);
    for (const src of await cards.locator('img').evaluateAll((imgs) => imgs.map((i) => i.getAttribute('src')))) {
      expect(src).toMatch(/^\/(images|uploads)\//);
    }
    await expect(catalogPage.card(ALTAVOZ.name).locator('img')).toHaveJSProperty('complete', true);
    await checkA11y('catàleg amb fotos');
  });

  test('criteri 2 · la foto de la targeta és la primera de la fitxa', async ({ page, catalogPage }) => {
    await catalogPage.goto();
    await expect(catalogPage.card(JAIMA.name).locator('img')).toHaveAttribute('src', JAIMA.photo);
    await catalogPage.openProduct(JAIMA.name);
    await expect(page.locator('.gallery__main')).toHaveAttribute('src', JAIMA.photo);
  });

  test('criteri 3 · si la foto no carrega, es veu la il·lustració i no una imatge trencada', async ({ page, catalogPage }) => {
    await page.route(`**${ALTAVOZ.photo}`, (route) => route.fulfill({ status: 404, body: '' }));
    await catalogPage.goto();
    const card = catalogPage.card(ALTAVOZ.name);
    await expect(card.locator('img')).toHaveCount(0);
    await expect(card.locator('.card__glyph')).toBeVisible();
  });

  test('criteri 4 · la fitxa continua mostrant les fotos i es pot consultar la disponibilitat', async ({ page, productPage }) => {
    await productPage.goto(JAIMA.id);
    await expect(page.getByRole('img', { name: 'Carpa jaima blanca montada en un jardín' })).toBeVisible();
    await page.getByRole('button', { name: 'Ver imagen 2' }).click();
    await expect(page.getByRole('img', { name: 'Interior de la carpa jaima con mesas' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Disponibilidad' })).toBeVisible();
  });

  test('criteri 5 · un esborrany es desa sense foto, però per publicar en cal una', async ({ page, sellerProductFormPage: form }) => {
    await newDraft(page, form, 'Sin foto');
    await expect(page.getByRole('note')).toHaveCount(0);
    await form.publish();
    await expect(page.getByRole('alert')).toContainText('al menos una foto');
    await expect(form.statusBadge).toHaveText('Borrador');
  });

  test('criteri 6 · d\'un producte publicat no se\'n pot esborrar l\'última foto', async ({ page, sellerProductFormPage: form }) => {
    await newDraft(page, form, 'Una foto');
    await form.uploadPhoto({ name: 'silla.png', mimeType: 'image/png', buffer: pngImage() });
    await form.publish();
    await expect(form.statusBadge).toHaveText('Publicado');
    await form.photos.first().getByRole('button', { name: /^Eliminar/ }).click();
    await expect(page.getByRole('alert')).toHaveText('Un producto publicado necesita al menos una foto: añade otra antes de borrar esta');
    await expect(form.photos).toHaveCount(1);
  });

  test('criteris 6 i 7 · un producte publicat sense foto explica que cal afegir-ne una i no es desa', async ({ page, sellerProductFormPage: form }) => {
    test.skip(!canUseDatabase, 'Necessita la base de dades del stack de proves');
    const name = await newDraft(page, form, 'Publicado sin foto');
    // Un producte publicat sense foto (com els que hi havia abans d'aquesta història): es prepara amb SQL.
    sql(`UPDATE products SET status = 'published' WHERE name = ${literal(name)};`);
    await page.reload();
    await expect(form.statusBadge).toHaveText('Publicado');
    await expect(page.getByRole('note')).toHaveText(NO_PHOTO);
    await form.saveDraft.click();
    await expect(page.getByRole('alert')).toHaveText('Añade al menos una foto para guardar los cambios de un producto publicado');

    await form.uploadPhoto({ name: 'silla.png', mimeType: 'image/png', buffer: pngImage() });
    await expect(page.getByRole('note')).toHaveCount(0);
    await form.saveDraft.click();
    await expect(page.getByRole('status')).toHaveText('Cambios guardados.');
  });
});
