import { APIRequestContext, Page, expect } from '@playwright/test';

export const API = 'http://localhost:8080';

export const ADMIN = {
  email: process.env['E2E_ADMIN_EMAIL'] ?? 'admin@inventario.local',
  password: process.env['E2E_ADMIN_PASSWORD'] ?? 'Admin12345!',
};

/** Texto único por ejecución: las pruebas se pueden repetir sin pisarse entre sí. */
export function unique(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** El backend guarda el SKU en mayúsculas. */
export function uniqueSku(): string {
  return unique('E2E-').toUpperCase();
}

export async function apiLogin(request: APIRequestContext, email: string, password: string) {
  const res = await request.post(`${API}/api/auth/login`, { data: { email, password } });
  expect(res.ok(), `El login de ${email} falló con estado ${res.status()}`).toBeTruthy();
  return (await res.json()) as { accessToken: string; expiresIn: number };
}

/** Deja la sesión ya iniciada en el navegador, sin pasar por la pantalla de login. */
export async function startSession(
  page: Page,
  request: APIRequestContext,
  email: string,
  password: string,
) {
  const { accessToken, expiresIn } = await apiLogin(request, email, password);
  await page.addInitScript(
    ({ token, expiresAt }) => {
      localStorage.setItem('inventario.token', token);
      localStorage.setItem('inventario.expiresAt', String(expiresAt));
    },
    { token: accessToken, expiresAt: Date.now() + expiresIn * 1000 },
  );
}

/** Inicia sesión tecleando en la pantalla de login. */
export async function uiLogin(page: Page, email: string, password: string) {
  await page.getByLabel('Correo').fill(email);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Ingresar' }).click();
}

/** Crea una cuenta USER por la API. */
export async function createUser(request: APIRequestContext) {
  const email = `${unique('e2e.')}@mail.com`;
  const password = 'Clave12345';
  const res = await request.post(`${API}/api/auth/registro`, {
    data: { nombre: 'Usuario E2E', email, password },
  });
  expect(res.status()).toBe(201);
  return { email, password };
}

/** Crea un producto por la API (requiere el token de un ADMIN). */
export async function createProduct(
  request: APIRequestContext,
  adminToken: string,
  opts: { precio?: number; stockMinimo?: number } = {},
) {
  const sku = uniqueSku();
  const nombre = `Producto ${sku}`;
  const res = await request.post(`${API}/api/productos`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { sku, nombre, precio: opts.precio ?? 10000, stockMinimo: opts.stockMinimo ?? 2 },
  });
  expect(res.status()).toBe(201);
  const body = await res.json();
  return { id: body.id as number, sku, nombre };
}

/** Busca un producto por su SKU en el listado y devuelve su fila. */
export async function searchProduct(page: Page, sku: string) {
  await page.goto('/productos');
  await page.getByLabel('Buscar (nombre o SKU)').fill(sku);
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  return page.getByRole('row').filter({ hasText: sku });
}