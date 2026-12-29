import { expect, test } from '@playwright/test';
import { ADMIN, createUser, uiLogin, unique } from './support';

test.describe('autenticación', () => {
  test('credenciales incorrectas muestran un error y no inician sesión', async ({ page }) => {
    await page.goto('/login');
    await uiLogin(page, ADMIN.email, 'clave-incorrecta');

    // Si el texto no coincide, Playwright imprime el texto real que encontró
    await expect(page.locator('p.error')).toContainText('incorrectos');
    await expect(page).toHaveURL(/\/login/);
  });

  test('un ADMIN inicia sesión, llega al dashboard y puede cerrar sesión', async ({ page }) => {
    await page.goto('/login');
    await uiLogin(page, ADMIN.email, ADMIN.password);

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await expect(page.getByRole('banner')).toContainText(ADMIN.email);
    await expect(page.getByRole('banner')).toContainText('ADMIN');

    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(/\/login/);
  });

  test('sin sesión, una ruta protegida lleva al login y tras entrar vuelve a ella', async ({ page }) => {
    await page.goto('/productos');
    await expect(page).toHaveURL(/\/login\?returnUrl=%2Fproductos/);

    await uiLogin(page, ADMIN.email, ADMIN.password);

    await expect(page).toHaveURL(/\/productos$/);
    await expect(page.getByRole('heading', { name: 'Productos', exact: true })).toBeVisible();
  });

  test('un token inválido cierra la sesión y lleva al login', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('inventario.token', 'token.invalido.firma');
      localStorage.setItem('inventario.expiresAt', String(Date.now() + 3_600_000));
    });

    // El navegador cree que hay sesión, pero la API responde 401 y el interceptor la cierra
    await page.goto('/productos');

    await expect(page).toHaveURL(/\/login/);
  });

  test('registro: crea una cuenta USER y entra directamente', async ({ page }) => {
    const email = `${unique('nuevo.')}@mail.com`;

    await page.goto('/registro');
    await page.getByLabel('Nombre').fill('Luis E2E');
    await page.getByLabel('Correo').fill(email);
    await page.getByLabel('Contraseña', { exact: true }).fill('Clave12345');
    await page.getByLabel('Repite la contraseña').fill('Clave12345');
    await page.getByRole('button', { name: 'Crear cuenta' }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole('banner')).toContainText(email);
    await expect(page.getByRole('banner')).toContainText('USER');
  });

  test('registro: un correo ya registrado muestra el error del servidor', async ({ page, request }) => {
    const existing = await createUser(request);

    await page.goto('/registro');
    await page.getByLabel('Nombre').fill('Otra persona');
    await page.getByLabel('Correo').fill(existing.email);
    await page.getByLabel('Contraseña', { exact: true }).fill('Clave12345');
    await page.getByLabel('Repite la contraseña').fill('Clave12345');
    await page.getByRole('button', { name: 'Crear cuenta' }).click();

    await expect(page.getByText(/Ya existe una cuenta/)).toBeVisible();
    await expect(page).toHaveURL(/\/registro/);
  });
});