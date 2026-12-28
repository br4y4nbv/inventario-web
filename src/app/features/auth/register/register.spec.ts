import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { fakeJwt } from '../../../testing/fake-jwt';
import { Register } from './register';

describe('Register', () => {
  beforeEach(() => localStorage.clear());

  function setup() {
    TestBed.configureTestingModule({
      imports: [Register],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const http = TestBed.inject(HttpTestingController);

    const fixture = TestBed.createComponent(Register);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    const type = (name: string, value: string) => {
      const input = el.querySelector<HTMLInputElement>(`[formControlName="${name}"]`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const fillValid = (overrides: Partial<Record<'nombre' | 'email' | 'password' | 'confirm', string>> = {}) => {
      const v = { nombre: 'Luis', email: 'luis@mail.com', password: 'luis1234', confirm: 'luis1234', ...overrides };
      (Object.keys(v) as (keyof typeof v)[]).forEach((k) => type(k, v[k]));
    };
    const submit = () => el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));

    return { fixture, el, http, navigateByUrl, fillValid, submit };
  }

  it('con el formulario vacío no envía nada y muestra los errores', async () => {
    const { fixture, el, http, submit } = setup();

    submit();
    await fixture.whenStable();

    http.expectNone('/api/auth/registro');
    expect(el.textContent).toContain('Este campo es obligatorio.');
    http.verify();
  });

  it('si las contraseñas no coinciden no envía nada', async () => {
    const { fixture, el, http, fillValid, submit } = setup();

    fillValid({ confirm: 'otra1234' });
    submit();
    await fixture.whenStable();

    http.expectNone('/api/auth/registro');
    expect(el.textContent).toContain('Las contraseñas no coinciden.');
    http.verify();
  });

  it('un correo ya registrado (409) muestra el mensaje del servidor y no navega', async () => {
    const { fixture, el, http, navigateByUrl, fillValid, submit } = setup();

    fillValid();
    submit();

    const req = http.expectOne('/api/auth/registro');
    // La confirmación de contraseña es solo del cliente: no debe viajar al servidor
    expect(req.request.body).toEqual({ nombre: 'Luis', email: 'luis@mail.com', password: 'luis1234' });
    req.flush(
      { title: 'Conflict', status: 409, detail: 'Ya existe una cuenta con ese correo' },
      { status: 409, statusText: 'Conflict' },
    );
    await fixture.whenStable();

    expect(el.textContent).toContain('Ya existe una cuenta con ese correo');
    expect(navigateByUrl).not.toHaveBeenCalled();
    http.verify();
  });

  it('los errores 400 del servidor se muestran junto a su campo', async () => {
    const { fixture, el, http, fillValid, submit } = setup();

    fillValid();
    submit();
    http.expectOne('/api/auth/registro').flush(
      { status: 400, detail: 'Hay errores de validación', errores: { nombre: 'Máximo 100 caracteres' } },
      { status: 400, statusText: 'Bad Request' },
    );
    await fixture.whenStable();

    expect(el.textContent).toContain('Máximo 100 caracteres');
    http.verify();
  });

  it('un registro correcto inicia sesión con las mismas credenciales y va al dashboard', async () => {
    const { fixture, http, navigateByUrl, fillValid, submit } = setup();

    fillValid();
    submit();
    http
      .expectOne('/api/auth/registro')
      .flush({ id: 7, nombre: 'Luis', email: 'luis@mail.com', rol: 'USER' }, { status: 201, statusText: 'Created' });

    const login = http.expectOne('/api/auth/login');
    expect(login.request.body).toEqual({ email: 'luis@mail.com', password: 'luis1234' });
    login.flush({ accessToken: fakeJwt({ sub: 'luis@mail.com', rol: 'USER' }), tokenType: 'Bearer', expiresIn: 3600 });
    await fixture.whenStable();

    expect(navigateByUrl).toHaveBeenCalledWith('/dashboard');
    http.verify();
  });
});