import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/auth/auth.guards';
import { Login } from './features/auth/login/login';
import { Forbidden } from './features/errors/forbidden/forbidden';
import { ProductForm } from './features/products/product-form/product-form';
import { ProductMovements } from './features/movements/product-movements/product-movements';
import { Dashboard } from './features/dashboard/dashboard';
import { Register } from './features/auth/register/register';
import { ProductList } from './features/products/product-list/product-list';

export const routes: Routes = [
  { path: 'login', component: Login, canActivate: [guestGuard] },
  { path: 'registro', component: Register, canActivate: [guestGuard] },
  { path: 'productos', component: ProductList, canActivate: [authGuard] },
  { path: 'productos/:id/movimientos', component: ProductMovements, canActivate: [authGuard] },
  { path: 'forbidden', component: Forbidden },
  { path: 'dashboard', component: Dashboard, canActivate: [authGuard] },
  { path: 'admin/productos/nuevo', component: ProductForm, canActivate: [roleGuard('ADMIN')] },
  { path: 'admin/productos/:id/editar', component: ProductForm, canActivate: [roleGuard('ADMIN')] },
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  { path: '**', redirectTo: 'dashboard' },
];