import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { fakeJwt, storeSession } from '../../testing/fake-jwt';
import { Auth } from './auth';

describe('Auth', () => {
  beforeEach(() => localStorage.clear());

  // Importante: la sesión guardada se lee al crear el servicio, así que se prepara antes de llamar a setup()
  function setup() {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    return { auth: TestBed.inject(Auth), http: TestBed.inject(HttpTestingController) };
  }

  it('arranca sin sesión cuando no hay token guardado', () => {
    const { auth } = setup();
    expect(auth.isLoggedIn()).toBe(false);
    expect(auth.token).toBeNull();
    expect(auth.role()).toBeNull();
  });

  it('recupera una sesión vigente y lee el correo y el rol del token', () => {
    storeSession(fakeJwt({ sub: 'admin@ejemplo.com', rol: 'ADMIN' }));
    const { auth } = setup();

    expect(auth.isLoggedIn()).toBe(true);
    expect(auth.email()).toBe('admin@ejemplo.com');
    expect(auth.role()).toBe('ADMIN');
    expect(auth.hasRole('ADMIN')).toBe(true);
    expect(auth.hasRole('USER')).toBe(false);
    expect(auth.hasRole('USER', 'ADMIN')).toBe(true);
  });

  it('descarta una sesión vencida y limpia el almacenamiento', () => {
    storeSession(fakeJwt({ sub: 'a@b.com', rol: 'USER' }), -10);
    const { auth } = setup();

    expect(auth.isLoggedIn()).toBe(false);
    expect(localStorage.getItem('inventario.token')).toBeNull();
  });

  it('login envía las credenciales, guarda la sesión y expone el rol', () => {
    const { auth, http } = setup();
    const token = fakeJwt({ sub: 'luis@mail.com', rol: 'USER' });

    auth.login({ email: 'luis@mail.com', password: 'luis1234' }).subscribe();

    const req = http.expectOne('/api/auth/login');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'luis@mail.com', password: 'luis1234' });
    req.flush({ accessToken: token, tokenType: 'Bearer', expiresIn: 3600 });

    expect(auth.isLoggedIn()).toBe(true);
    expect(auth.role()).toBe('USER');
    expect(localStorage.getItem('inventario.token')).toBe(token);
    expect(Number(localStorage.getItem('inventario.expiresAt'))).toBeGreaterThan(Date.now());
    http.verify();
  });

  it('un login fallido no deja sesión', () => {
    const { auth, http } = setup();
    let status: number | undefined;

    auth.login({ email: 'a@b.com', password: 'mala' }).subscribe({ error: (e) => (status = e.status) });
    http
      .expectOne('/api/auth/login')
      .flush({ detail: 'Credenciales inválidas' }, { status: 401, statusText: 'Unauthorized' });

    expect(status).toBe(401);
    expect(auth.isLoggedIn()).toBe(false);
    expect(localStorage.getItem('inventario.token')).toBeNull();
    http.verify();
  });

  it('logout borra la sesión en memoria y en el almacenamiento', () => {
    storeSession(fakeJwt({ sub: 'a@b.com', rol: 'ADMIN' }));
    const { auth } = setup();

    auth.logout();

    expect(auth.isLoggedIn()).toBe(false);
    expect(auth.email()).toBeNull();
    expect(localStorage.getItem('inventario.token')).toBeNull();
    expect(localStorage.getItem('inventario.expiresAt')).toBeNull();
  });

  it('un token mal formado no rompe la app y no concede ningún rol', () => {
    storeSession('no-es-un-jwt');
    const { auth } = setup();

    expect(auth.role()).toBeNull();
    expect(auth.hasRole('ADMIN')).toBe(false);
  });

  it('register envía los datos a /api/auth/registro y no inicia sesión por sí solo', () => {
    const { auth, http } = setup();

    auth.register({ nombre: 'Luis', email: 'luis@mail.com', password: 'luis1234' }).subscribe();

    const req = http.expectOne('/api/auth/registro');
    expect(req.request.method).toBe('POST');
    req.flush({ id: 1, nombre: 'Luis', email: 'luis@mail.com', rol: 'USER' });

    expect(auth.isLoggedIn()).toBe(false);
    http.verify();
  });
});