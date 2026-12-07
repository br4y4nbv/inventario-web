import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { Observable } from 'rxjs';

/** Estado de una carga independiente: datos, o error si falló. */
export class Loadable<T> {
  readonly data = signal<T | null>(null);
  readonly error = signal(false);

  load(source$: Observable<T>): void {
    this.error.set(false);
    source$.subscribe({
      next: (value) => this.data.set(value),
      error: (err: HttpErrorResponse) => {
        // El 401 ya lo maneja el interceptor (cierra sesión y va al login)
        if (err.status !== 401) this.error.set(true);
      },
    });
  }
}