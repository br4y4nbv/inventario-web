import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { Auth } from '../../core/auth/auth';
import { Movimiento } from '../movements/movement.models';
import { MovementService } from '../movements/movement.service';
import { Page, Producto } from '../products/product.models';
import { ProductService } from '../products/product.service';
import { Loadable } from '../../shared/loadable';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, DatePipe],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit {
  private products = inject(ProductService);
  private movements = inject(MovementService);
  private router = inject(Router);
  protected readonly auth = inject(Auth);

  protected activos = new Loadable<number>();
  protected desactivados = new Loadable<number>();
  protected stockBajo = new Loadable<Page<Producto>>();
  protected topStock = new Loadable<Producto[]>();
  protected recientes = new Loadable<Movimiento[]>();

  protected hasError = computed(
    () =>
      this.activos.error() ||
      this.desactivados.error() ||
      this.stockBajo.error() ||
      this.topStock.error() ||
      this.recientes.error(),
  );

  // Escala común del gráfico: el mayor entre stock y stock mínimo de lo que se muestra
  private maxScale = computed(() => {
    const items = this.topStock.data() ?? [];
    return Math.max(1, ...items.flatMap((p) => [p.stock, p.stockMinimo]));
  });

  ngOnInit(): void {
    this.reload();
  }

  protected reload(): void {
    // Con size=1 solo nos interesa el total, no los datos
    this.activos.load(
      this.products.list({ activo: true, dir: 'asc', page: 0, size: 1 }).pipe(map((p) => p.page.totalElements)),
    );
    this.desactivados.load(
      this.products.list({ activo: false, dir: 'asc', page: 0, size: 1 }).pipe(map((p) => p.page.totalElements)),
    );
    this.stockBajo.load(this.products.lowStock(0, 5));
    this.topStock.load(
      this.products
        .list({ activo: true, sort: 'stock', dir: 'desc', page: 0, size: 8 })
        .pipe(map((p) => p.content)),
    );
    this.recientes.load(
      this.movements
        .listAll({ sort: 'fecha', dir: 'desc', page: 0, size: 8 })
        .pipe(map((p) => p.content)),
    );
  }

  protected barWidth(units: number): number {
    return (units / this.maxScale()) * 100;
  }

  /** Efecto real sobre el stock: la SALIDA viaja en positivo pero resta. */
  protected delta(m: Movimiento): number {
    return m.tipo === 'SALIDA' ? -Math.abs(m.cantidad) : m.cantidad;
  }

  protected logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}