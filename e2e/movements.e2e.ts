import { expect, test } from '@playwright/test';
import { ADMIN, apiLogin, createProduct, startSession } from './support';

test.describe('movimientos de stock', () => {
  test('una entrada suma stock y queda en el historial y en el dashboard', async ({ page, request }) => {
    const { accessToken } = await apiLogin(request, ADMIN.email, ADMIN.password);
    const product = await createProduct(request, accessToken);
    await startSession(page, request, ADMIN.email, ADMIN.password);

    await page.goto(`/productos/${product.id}/movimientos`);
    await expect(page.getByRole('heading', { name: product.nombre })).toBeVisible();
    await expect(page.locator('p.stock strong')).toHaveText('0');

    const registro = page.locator('section').filter({
      has: page.getByRole('heading', { name: 'Registrar movimiento' }),
    });
    await registro.getByLabel('Cantidad').fill('8');
    await registro.getByLabel('Motivo').fill('Compra E2E');
    await registro.getByRole('button', { name: 'Registrar', exact: true }).click();

    await expect(page.getByText('Movimiento registrado. Stock resultante: 8.')).toBeVisible();
    await expect(page.locator('p.stock strong')).toHaveText('8');

    const historyRow = page.getByRole('row').filter({ hasText: 'Compra E2E' });
    await expect(historyRow).toContainText('ENTRADA');
    await expect(historyRow).toContainText('+8');

    // El movimiento también aparece en el feed global del dashboard
    await page.getByRole('link', { name: 'Dashboard' }).click();
    await expect(page.getByRole('row').filter({ hasText: product.sku })).toContainText('+8');
  });

  test('una salida resta, y una mayor al stock se rechaza sin cambiarlo', async ({ page, request }) => {
    const { accessToken } = await apiLogin(request, ADMIN.email, ADMIN.password);
    const product = await createProduct(request, accessToken);
    await startSession(page, request, ADMIN.email, ADMIN.password);

    await page.goto(`/productos/${product.id}/movimientos`);
    const registro = page.locator('section').filter({
      has: page.getByRole('heading', { name: 'Registrar movimiento' }),
    });
    const registrar = registro.getByRole('button', { name: 'Registrar', exact: true });

    // Stock 5
    await registro.getByLabel('Cantidad').fill('5');
    await registrar.click();
    await expect(page.locator('p.stock strong')).toHaveText('5');

    // Salida válida: queda en 3 y el historial la muestra con signo negativo
    await registro.getByLabel('Tipo').selectOption('SALIDA');
    await registro.getByLabel('Cantidad').fill('2');
    await registro.getByLabel('Motivo').fill('Venta E2E');
    await registrar.click();
    await expect(page.locator('p.stock strong')).toHaveText('3');
    await expect(page.getByRole('row').filter({ hasText: 'Venta E2E' })).toContainText('-2');

    // Salida mayor al stock: el servidor la rechaza y el stock no cambia
    await registro.getByLabel('Cantidad').fill('9');
    await registrar.click();
    await expect(registro.getByRole('alert')).toContainText('Stock insuficiente');
    await expect(page.locator('p.stock strong')).toHaveText('3');
  });

  test('el formulario no envía cantidades inválidas', async ({ page, request }) => {
    const { accessToken } = await apiLogin(request, ADMIN.email, ADMIN.password);
    const product = await createProduct(request, accessToken);
    await startSession(page, request, ADMIN.email, ADMIN.password);

    let enviado = false;
    page.on('request', (r) => {
      if (r.method() === 'POST' && r.url().includes('/movimientos')) enviado = true;
    });

    await page.goto(`/productos/${product.id}/movimientos`);
    const registro = page.locator('section').filter({
      has: page.getByRole('heading', { name: 'Registrar movimiento' }),
    });
    await registro.getByLabel('Cantidad').fill('0');
    await registro.getByRole('button', { name: 'Registrar', exact: true }).click();

    await expect(page.getByText('La cantidad debe ser positiva.')).toBeVisible();
    expect(enviado).toBe(false);
  });
});