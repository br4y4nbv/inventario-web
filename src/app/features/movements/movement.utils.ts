import { Movimiento } from './movement.models';

/** Efecto real sobre el stock: la SALIDA viaja en positivo pero resta. */
export function stockDelta(m: Pick<Movimiento, 'tipo' | 'cantidad'>): number {
  return m.tipo === 'SALIDA' ? -Math.abs(m.cantidad) : m.cantidad;
}