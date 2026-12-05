import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ProblemDetail } from '../../movements/movement.models';
import { Producto } from '../product.models';
import { ProductService } from '../product.service';

type Field = 'sku' | 'nombre' | 'precio' | 'stockMinimo';

const notBlank = (c: AbstractControl): ValidationErrors | null =>
  typeof c.value === 'string' && c.value.trim() === '' ? { required: true } : null;

const entero = (c: AbstractControl): ValidationErrors | null =>
  c.value === null || Number.isInteger(c.value) ? null : { entero: true };

@Component({
  selector: 'app-product-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './product-form.html',
  styleUrl: './product-form.css',
})
export class ProductForm implements OnInit {
  private fb = inject(FormBuilder);
  private service = inject(ProductService);
  private idParam = inject(ActivatedRoute).snapshot.paramMap.get('id');

  protected readonly editId = this.idParam === null ? null : Number(this.idParam);
  protected readonly isEdit = this.editId !== null;

  protected form = this.fb.group({
    sku: this.fb.nonNullable.control('', [Validators.required, notBlank, Validators.maxLength(50)]),
    nombre: this.fb.nonNullable.control('', [Validators.required, notBlank, Validators.maxLength(150)]),
    precio: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
    stockMinimo: this.fb.control<number | null>(null, [
      Validators.required,
      Validators.min(0),
      entero,
    ]),
  });

  protected ready = signal(!this.isEdit);
  protected loadError = signal<string | null>(null);
  protected saving = signal(false);
  protected errors = signal<string[]>([]);
  protected saved = signal<Producto | null>(null);

  ngOnInit(): void {
    if (!this.isEdit) return;

    const id = this.editId!;
    if (!Number.isInteger(id) || id <= 0) {
      this.loadError.set('El producto indicado no es válido.');
      return;
    }

    this.form.controls.sku.disable(); // el SKU no se puede editar
    this.service.get(id).subscribe({
      next: (p) => {
        if (!p.activo) {
          this.loadError.set('Este producto está desactivado y no se puede editar.');
          return;
        }
        this.form.patchValue({
          sku: p.sku,
          nombre: p.nombre,
          precio: p.precio,
          stockMinimo: p.stockMinimo,
        });
        this.ready.set(true);
      },
      error: (err: HttpErrorResponse) => {
        if (err.status === 401) return; // lo maneja el interceptor
        this.loadError.set(
          err.status === 404 ? 'El producto no existe.' : 'No se pudo cargar el producto.',
        );
      },
    });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.errors.set([]);
    this.saved.set(null);

    const v = this.form.getRawValue();
    const nombre = v.nombre.trim();
    const precio = v.precio!;
    const stockMinimo = v.stockMinimo!;

    const request$ = this.isEdit
      ? this.service.update(this.editId!, { nombre, precio, stockMinimo })
      : this.service.create({ sku: v.sku.trim(), nombre, precio, stockMinimo });

    request$.subscribe({
      next: (producto) => {
        this.saving.set(false);
        this.saved.set(producto);
        if (!this.isEdit) this.form.reset(); // listo para crear otro
      },
      error: (err: HttpErrorResponse) => this.handleError(err),
    });
  }

  /** Mensaje de error de un campo: primero los del servidor, luego los del cliente. */
  protected fieldError(name: Field): string | null {
    const c = this.form.controls[name];
    if (c.hasError('server')) return c.getError('server');
    if (!c.touched) return null;
    if (c.hasError('required')) return 'Este campo es obligatorio.';
    if (c.hasError('min')) return 'No puede ser negativo.';
    if (c.hasError('maxlength')) return `Máximo ${c.getError('maxlength').requiredLength} caracteres.`;
    if (c.hasError('entero')) return 'Debe ser un número entero.';
    return null;
  }

  private handleError(err: HttpErrorResponse): void {
    this.saving.set(false);
    const problem: ProblemDetail | null =
      err.error && typeof err.error === 'object' ? err.error : null;

    switch (err.status) {
      case 401:
        return; // lo maneja el interceptor
      case 400: {
        // Cada mensaje va junto a su campo; los que no corresponden a un campo, a la lista general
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
      case 403:
        this.errors.set(['No tienes permiso para realizar esta acción.']);
        return;
      case 404:
        this.errors.set(['El producto ya no existe.']);
        return;
      case 409:
        if (this.isEdit) {
          this.errors.set([
            problem?.detail ?? 'El producto cambió mientras lo editabas. Recarga e inténtalo de nuevo.',
          ]);
        } else {
          const sku = this.form.controls.sku;
          sku.setErrors({ server: problem?.detail ?? 'Ya existe un producto con ese SKU.' });
          sku.markAsTouched();
        }
        return;
      default:
        this.errors.set(['No se pudo conectar con el servidor.']);
    }
  }
}