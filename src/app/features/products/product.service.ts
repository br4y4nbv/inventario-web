import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Page, ProductFilters, Producto, ProductoCreate, ProductoUpdate } from './product.models';

@Injectable({ providedIn: 'root' })
export class ProductService {
  private http = inject(HttpClient);

  get(id: number): Observable<Producto> {
    return this.http.get<Producto>(`/api/productos/${id}`);
  }

  list(f: ProductFilters): Observable<Page<Producto>> {
    let params = new HttpParams()
      .set('activo', f.activo)
      .set('page', f.page)
      .set('size', f.size);

    if (f.q) params = params.set('q', f.q);
    if (f.stockBajo !== undefined) params = params.set('stockBajo', f.stockBajo);
    if (f.precioMin !== undefined) params = params.set('precioMin', f.precioMin);
    if (f.precioMax !== undefined) params = params.set('precioMax', f.precioMax);
    if (f.sort) params = params.set('sort', f.sort).set('dir', f.dir);

    return this.http.get<Page<Producto>>('/api/productos', { params });
  }

  create(body: ProductoCreate): Observable<Producto> {
    return this.http.post<Producto>('/api/productos', body);
  }

  update(id: number, body: ProductoUpdate): Observable<Producto> {
    return this.http.put<Producto>(`/api/productos/${id}`, body);
  }

  deactivate(id: number): Observable<void> {
    return this.http.delete<void>(`/api/productos/${id}`);
  }

  lowStock(page = 0, size = 5): Observable<Page<Producto>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<Page<Producto>>('/api/productos/stock-bajo', { params });
  }
}