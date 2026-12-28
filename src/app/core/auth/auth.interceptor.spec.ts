import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { fakeJwt, storeSession } from '../../testing/fake-jwt';
import { Auth } from './auth';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  beforeEach(() => localStorage.clear());

  function setup(withSession: boolean) {
    if (withSession) storeSession(fakeJwt({ sub: 'admin@ejemplo.com', rol: 'ADMIN' }));

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    return {
      client: TestBed.inject(HttpClient),
      http: TestBed.inject(HttpTestingController),
      auth: TestBed.inject(Auth),
      navigate,
    };
  }

  it('adjunta el token Bearer a las peticiones de la API cuando hay sesión', () => {
    const { client, http, auth } = setup(true);

    client.get('/api/productos').subscribe();

    const req = http.expectOne('/api/productos');
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${auth.token}`);
    req.flush({});
    http.verify();
  });

  it('no adjunta nada cuando no hay sesión', () => {
    const { client, http } = setup(false);

    client.get('/api/productos').subscribe();

    const req = http.expectOne('/api/productos');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
    http.verify();
  });

  it('no adjunta el token al login ni al registro, aunque haya sesión', () => {
    const { client, http } = setup(true);

    client.post('/api/auth/login', {}).subscribe();
    client.post('/api/auth/registro', {}).subscribe();

    const login = http.expectOne('/api/auth/login');
    const registro = http.expectOne('/api/auth/registro');
    expect(login.request.headers.has('Authorization')).toBe(false);
    expect(registro.request.headers.has('Authorization')).toBe(false);
    login.flush({});
    registro.flush({});
    http.verify();
  });

  it('no toca las peticiones que no son de la API', () => {
    const { client, http } = setup(true);

    client.get('/assets/config.json').subscribe();

    const req = http.expectOne('/assets/config.json');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
    http.verify();
  });

  it('un 401 en una ruta protegida cierra la sesión, redirige al login y propaga el error', () => {
    const { client, http, auth, navigate } = setup(true);
    let status: number | undefined;

    client.get('/api/productos').subscribe({ error: (e) => (status = e.status) });
    http.expectOne('/api/productos').flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(status).toBe(401);
    expect(auth.isLoggedIn()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login']);
    http.verify();
  });

  it('un 401 del login (credenciales incorrectas) no cierra sesión ni redirige', () => {
    const { client, http, auth, navigate } = setup(true);

    client.post('/api/auth/login', {}).subscribe({ error: () => undefined });
    http.expectOne('/api/auth/login').flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(auth.isLoggedIn()).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
    http.verify();
  });

  it('otros errores (409, 500) llegan intactos al llamador y no cierran la sesión', () => {
    const { client, http, auth, navigate } = setup(true);
    let status: number | undefined;

    client.get('/api/productos').subscribe({ error: (e) => (status = e.status) });
    http.expectOne('/api/productos').flush({}, { status: 409, statusText: 'Conflict' });

    expect(status).toBe(409);
    expect(auth.isLoggedIn()).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
    http.verify();
  });
});