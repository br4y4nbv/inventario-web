import { expect, test } from '@playwright/test';
import { ADMIN, API, apiLogin, createProduct, createUser, searchProduct, startSession, uniqueSku } from './support';

test.describe('permisos de un USER', () => {
  test('no ve las acciones de administración y /admin lo manda a 403', async ({ page, request }) => {
    const { accessToken } = await apiLogin(request, ADMIN.email, ADMIN.password);
    const product = await createProduct(request, accessToken);
    const user = await createUser(request);
    await startSession(page, request, user.email, user.password);

    const row = await searchProduct(page, product.sku);
    await expect(row.getByRole('link', { name: 'Movimientos' })).toBeVisible();
    await expect(row.getByRole('link', { name: 'Editar' })).toHaveCount(0);
    await expect(row.getByRole('button', { name: 'Desactivar' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: '+ Nuevo producto' })).toHaveCount(0);

    await page.goto('/admin/productos/nuevo');
    await expect(page).toHaveURL(/\/forbidden/);
    await expect(page.getByText('No tienes permiso para ver esta página.')).toBeVisible();
  });

  test('la API rechaza con 403 lo que la interfaz solo oculta', async ({ request }) => {
    const user = await createUser(request);
    const { accessToken } = await apiLogin(request, user.email, user.password);

    const res = await request.post(`${API}/api/productos`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      data: { sku: uniqueSku(), nombre: 'No debería crearse', precio: 1000, stockMinimo: 1 },
    });

    expect(res.status()).toBe(403);
  });

  test('un USER sí puede registrar movimientos y queda como responsable', async ({ page, request }) => {
    const { accessToken } = await apiLogin(request, ADMIN.email, ADMIN.password);
    const product = await createProduct(request, accessToken);
    const user = await createUser(request);
    await startSession(page, request, user.email, user.password);

    await page.goto(`/productos/${product.id}/movimientos`);
    const registro = page.locator('section').filter({
      has: page.getByRole('heading', { name: 'Registrar movimiento' }),
    });
    await registro.getByLabel('Cantidad').fill('3');
    await registro.getByLabel('Motivo').fill('Entrada hecha por USER');
    await registro.getByRole('button', { name: 'Registrar', exact: true }).click();

    await expect(page.getByText('Movimiento registrado. Stock resultante: 3.')).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: 'Entrada hecha por USER' })).toContainText(
      'Usuario E2E',
    );
  });
});