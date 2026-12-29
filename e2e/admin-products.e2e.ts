import { expect, test } from '@playwright/test';
import { ADMIN, apiLogin, createProduct, searchProduct, startSession, uniqueSku } from './support';

test.describe('gestión de productos (ADMIN)', () => {
  test.beforeEach(async ({ page, request }) => {
    await startSession(page, request, ADMIN.email, ADMIN.password);
  });

  test('crear un producto lo deja en el listado con stock 0', async ({ page }) => {
    const sku = uniqueSku();

    await page.goto('/admin/productos/nuevo');
    await page.getByLabel('SKU').fill(sku);
    await page.getByLabel('Nombre').fill(`Teclado ${sku}`);
    await page.getByLabel('Precio').fill('89900');
    await page.getByLabel('Stock mínimo').fill('5');
    await page.getByRole('button', { name: 'Crear producto' }).click();

    await expect(page.getByText(/Producto creado/)).toContainText(sku);

    const row = await searchProduct(page, sku);
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(`Teclado ${sku}`);
    await expect(row).toContainText('Activo');
    await expect(row).toContainText('Stock bajo'); // nace con stock 0 y mínimo 5
  });

  test('un SKU repetido muestra el error junto al campo, aunque se escriba en minúsculas', async ({
    page,
    request,
  }) => {
    const { accessToken } = await apiLogin(request, ADMIN.email, ADMIN.password);
    const existing = await createProduct(request, accessToken);

    await page.goto('/admin/productos/nuevo');
    await page.getByLabel('SKU').fill(existing.sku.toLowerCase());
    await page.getByLabel('Nombre').fill('Otro producto');
    await page.getByLabel('Precio').fill('1000');
    await page.getByLabel('Stock mínimo').fill('1');
    await page.getByRole('button', { name: 'Crear producto' }).click();

    await expect(page.getByText(/Ya existe un producto con el SKU/)).toBeVisible();
  });

  test('editar cambia nombre y precio, y el SKU no se puede modificar', async ({ page, request }) => {
    const { accessToken } = await apiLogin(request, ADMIN.email, ADMIN.password);
    const product = await createProduct(request, accessToken);

    await page.goto(`/admin/productos/${product.id}/editar`);
    await expect(page.getByLabel('SKU')).toBeDisabled();
    await expect(page.getByLabel('SKU')).toHaveValue(product.sku);

    const nuevoNombre = `Renombrado ${product.sku}`;
    await page.getByLabel('Nombre').fill(nuevoNombre);
    await page.getByLabel('Precio').fill('12345');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByText('Cambios guardados.')).toBeVisible();

    const row = await searchProduct(page, product.sku);
    await expect(row).toContainText(nuevoNombre);
  });

  test('desactivar pide confirmación y mueve el producto a "Desactivados"', async ({ page, request }) => {
    const { accessToken } = await apiLogin(request, ADMIN.email, ADMIN.password);
    const product = await createProduct(request, accessToken);

    const row = await searchProduct(page, product.sku);

    // Cancelar no hace nada
    await row.getByRole('button', { name: 'Desactivar' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText(product.sku);
    await dialog.getByRole('button', { name: 'Cancelar' }).click();
    await expect(row).toHaveCount(1);

    // Confirmar lo saca de los activos
    await row.getByRole('button', { name: 'Desactivar' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Desactivar' }).click();
    await expect(page.getByText(/desactivado\./)).toBeVisible();
    await expect(row).toHaveCount(0);

    // Y aparece entre los desactivados, ya sin acciones de edición
    await page.getByLabel('Estado').selectOption('false');
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('Desactivado');
    await expect(row.getByRole('button', { name: 'Desactivar' })).toHaveCount(0);
    await expect(row.getByRole('link', { name: 'Editar' })).toHaveCount(0);
  });
});