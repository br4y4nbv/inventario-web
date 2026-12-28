import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { fakeJwt, storeSession } from '../../testing/fake-jwt';
import { authGuard, guestGuard, roleGuard } from './auth.guards';
import { Role } from './auth.models';

describe('guards', () => {
  beforeEach(() => localStorage.clear());

  /** Ejecuta el guard y devuelve true, o la URL a la que redirige. */
  function run(guard: CanActivateFn, url: string, session?: Role): boolean | string {
    if (session) storeSession(fakeJwt({ sub: 'x@y.com', rol: session }));

    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });

    const result = TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    ) as boolean | UrlTree;

    return result instanceof UrlTree ? TestBed.inject(Router).serializeUrl(result) : result;
  }

  describe('authGuard', () => {
    it('deja pasar con sesión', () => {
      expect(run(authGuard, '/productos', 'USER')).toBe(true);
    });

    it('sin sesión redirige al login recordando la ruta pedida', () => {
      expect(run(authGuard, '/productos')).toBe('/login?returnUrl=%2Fproductos');
    });
  });

  describe('roleGuard', () => {
    it('deja pasar a un ADMIN a una ruta de ADMIN', () => {
      expect(run(roleGuard('ADMIN'), '/admin/productos/nuevo', 'ADMIN')).toBe(true);
    });

    it('manda a /forbidden a un USER que pide una ruta de ADMIN', () => {
      expect(run(roleGuard('ADMIN'), '/admin/productos/nuevo', 'USER')).toBe('/forbidden');
    });

    it('sin sesión manda al login recordando la ruta', () => {
      expect(run(roleGuard('ADMIN'), '/admin/productos/nuevo')).toBe(
        '/login?returnUrl=%2Fadmin%2Fproductos%2Fnuevo',
      );
    });

    it('acepta varios roles', () => {
      expect(run(roleGuard('USER', 'ADMIN'), '/x', 'USER')).toBe(true);
    });
  });

  describe('guestGuard', () => {
    it('deja ver el login a quien no tiene sesión', () => {
      expect(run(guestGuard, '/login')).toBe(true);
    });

    it('con sesión manda al dashboard', () => {
      expect(run(guestGuard, '/login', 'USER')).toBe('/dashboard');
    });
  });
});