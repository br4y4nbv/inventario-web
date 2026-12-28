import { stockDelta } from './movement.utils';

describe('stockDelta', () => {
  it('la entrada suma', () => {
    expect(stockDelta({ tipo: 'ENTRADA', cantidad: 5 })).toBe(5);
  });

  it('la salida resta aunque viaje en positivo', () => {
    expect(stockDelta({ tipo: 'SALIDA', cantidad: 3 })).toBe(-3);
  });

  it('la salida no se invierte si llegara con signo negativo', () => {
    expect(stockDelta({ tipo: 'SALIDA', cantidad: -3 })).toBe(-3);
  });

  it('el ajuste conserva su signo', () => {
    expect(stockDelta({ tipo: 'AJUSTE', cantidad: -2 })).toBe(-2);
    expect(stockDelta({ tipo: 'AJUSTE', cantidad: 4 })).toBe(4);
  });
});