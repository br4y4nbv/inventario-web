import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { switchMap, tap } from 'rxjs';
import { Auth } from '../../../core/auth/auth';
import { ProblemDetail } from '../../movements/movement.models';

type Field = 'nombre' | 'email' | 'password' | 'confirm';

const notBlank = (c: AbstractControl): ValidationErrors | null =>
  typeof c.value === 'string' && c.value.trim() === '' ? { required: true } : null;

const passwordsMatch: ValidatorFn = (g) =>
  g.get('password')?.value === g.get('confirm')?.value ? null : { mismatch: true };

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: './register.css',
})
export class Register {
  private fb = inject(FormBuilder);
  private auth = inject(Auth);
  private router = inject(Router);

  protected form = this.fb.nonNullable.group(
    {
      nombre: ['', [Validators.required, notBlank, Validators.maxLength(100)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
      password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
      confirm: ['', Validators.required],
    },
    { validators: passwordsMatch },
  );

  protected saving = signal(false);
  protected errors = signal<string[]>([]);

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.errors.set([]);

    const v = this.form.getRawValue();
    const email = v.email.trim();
    let created = false;

    this.auth
      .register({ nombre: v.nombre.trim(), email, password: v.password })
      .pipe(
        tap(() => (created = true)),
        // Cuenta creada: inicia sesión con las mismas credenciales
        switchMap(() => this.auth.login({ email, password: v.password })),
      )
      .subscribe({
        next: () => this.router.navigateByUrl('/dashboard'),
        error: (err: HttpErrorResponse) => {
          if (created) {
            this.saving.set(false);
            this.errors.set([
              'Tu cuenta se creó, pero no pudimos iniciar sesión automáticamente. Inicia sesión con tu correo y contraseña.',
            ]);
          } else {
            this.handleError(err);
          }
        },
      });
  }

  /** Mensaje de error de un campo: primero los del servidor, luego los del cliente. */
  protected fieldError(name: Field): string | null {
    const c = this.form.controls[name];
    if (c.hasError('server')) return c.getError('server');
    if (!c.touched) return null;
    if (c.hasError('required')) return 'Este campo es obligatorio.';
    if (c.hasError('email')) return 'Correo no válido.';
    if (c.hasError('minlength')) return `Mínimo ${c.getError('minlength').requiredLength} caracteres.`;
    if (c.hasError('maxlength')) return `Máximo ${c.getError('maxlength').requiredLength} caracteres.`;
    if (name === 'confirm' && this.form.hasError('mismatch')) return 'Las contraseñas no coinciden.';
    return null;
  }

  private handleError(err: HttpErrorResponse): void {
    this.saving.set(false);
    const problem: ProblemDetail | null =
      err.error && typeof err.error === 'object' ? err.error : null;

    if (err.status === 400) {
      // Cada mensaje va junto a su campo; los que no corresponden a uno, a la lista general
      const general: string[] = [];
      for (const [key, msg] of Object.entries(problem?.errores ?? {})) {
        const control = this.form.get(key);
        if (control) {
          control.setErrors({ server: msg });
          control.markAsTouched();
        } else {
          general.push(msg);
        }
      }
      if (!problem?.errores) {
        general.push(problem?.detail ?? 'Los datos enviados no son válidos.');
      }
      this.errors.set(general);
      return;
    }

    if (err.status === 409) {
      const email = this.form.controls.email;
      email.setErrors({ server: problem?.detail ?? 'Ya existe una cuenta con ese correo.' });
      email.markAsTouched();
      return;
    }

    this.errors.set(['No se pudo conectar con el servidor.']);
  }
}