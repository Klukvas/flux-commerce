import { CarrierRegistry } from './carrier-registry';
import { CarrierError } from '../../../common/errors/carrier.error';
import type { CarrierProviderAdapter } from './carrier-provider.interface';

function createMockAdapter(name: string): CarrierProviderAdapter {
  return {
    carrierName: name,
    getRates: jest.fn(),
    createShipment: jest.fn(),
    trackShipment: jest.fn(),
    searchCities: jest.fn(),
    searchWarehouses: jest.fn(),
  };
}

describe('CarrierRegistry', () => {
  it('returns a registered adapter by name', () => {
    const np = createMockAdapter('nova-poshta');
    const registry = new CarrierRegistry([np]);

    expect(registry.get('nova-poshta')).toBe(np);
  });

  it('returns true from has() for registered carrier', () => {
    const np = createMockAdapter('nova-poshta');
    const registry = new CarrierRegistry([np]);

    expect(registry.has('nova-poshta')).toBe(true);
  });

  it('returns false from has() for unknown carrier', () => {
    const registry = new CarrierRegistry([]);

    expect(registry.has('unknown')).toBe(false);
  });

  it('throws CarrierError for unknown carrier from get()', () => {
    const registry = new CarrierRegistry([]);

    expect(() => registry.get('unknown')).toThrow(CarrierError);
    expect(() => registry.get('unknown')).toThrow('Unknown carrier: unknown');
  });

  it('registers multiple adapters', () => {
    const np = createMockAdapter('nova-poshta');
    const ups = createMockAdapter('ups');
    const registry = new CarrierRegistry([np, ups]);

    expect(registry.get('nova-poshta')).toBe(np);
    expect(registry.get('ups')).toBe(ups);
    expect(registry.has('nova-poshta')).toBe(true);
    expect(registry.has('ups')).toBe(true);
  });

  it('throws Error on duplicate carrier registration', () => {
    const np1 = createMockAdapter('nova-poshta');
    const np2 = createMockAdapter('nova-poshta');

    expect(() => new CarrierRegistry([np1, np2])).toThrow(
      'Duplicate carrier registered: nova-poshta',
    );
  });

  it('works with empty adapter list', () => {
    const registry = new CarrierRegistry([]);

    expect(registry.has('any')).toBe(false);
    expect(() => registry.get('any')).toThrow(CarrierError);
  });
});
