/** Crea un JWT falso (sin firma real) con el payload indicado. Solo para pruebas. */
export function fakeJwt(payload: { sub: string; rol: 'USER' | 'ADMIN'; exp?: number }): string {
  const encode = (obj: object) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const exp = payload.exp ?? Math.floor(Date.now() / 1000) + 3600;
  return `${encode({ alg: 'none' })}.${encode({ ...payload, exp })}.firma`;
}

/** Guarda una sesión en localStorage con las mismas claves que usa Auth. */
export function storeSession(token: string, expiresInSeconds = 3600): void {
  localStorage.setItem('inventario.token', token);
  localStorage.setItem('inventario.expiresAt', String(Date.now() + expiresInSeconds * 1000));
}