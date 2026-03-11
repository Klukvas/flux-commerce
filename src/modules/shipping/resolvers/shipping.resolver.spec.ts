import { ShippingResolver } from './shipping.resolver';
import { ShippingZonesService } from '../services/shipping-zones.service';
import { ShippingMethodsService } from '../services/shipping-methods.service';
import { ShippingRatesService } from '../services/shipping-rates.service';
import { FulfillmentsService, FulfillmentError } from '../services/fulfillments.service';
import { CarrierError } from '../../../common/errors/carrier.error';
import type {
  CarrierProviderAdapter,
  CarrierProviderRegistry,
} from '../adapters/carrier-provider.interface';

function createMockCarrierAdapter(): jest.Mocked<CarrierProviderAdapter> {
  return {
    carrierName: 'nova-poshta',
    getRates: jest.fn(),
    createShipment: jest.fn(),
    trackShipment: jest.fn(),
    searchCities: jest.fn(),
    searchWarehouses: jest.fn(),
  };
}

describe('ShippingResolver', () => {
  let resolver: ShippingResolver;
  let zones: jest.Mocked<ShippingZonesService>;
  let methods: jest.Mocked<ShippingMethodsService>;
  let rates: jest.Mocked<ShippingRatesService>;
  let fulfillments: jest.Mocked<FulfillmentsService>;
  let carrierRegistry: jest.Mocked<CarrierProviderRegistry>;
  let mockAdapter: jest.Mocked<CarrierProviderAdapter>;

  const mockZone = {
    id: 'sz-1',
    name: 'US Zone',
    countryCodes: ['US'],
    stateCodes: [],
    postalCodePatterns: [],
  };

  const mockMethod = {
    id: 'sm-1',
    name: 'Standard Shipping',
    description: '5-7 days',
    carrier: 'USPS',
    minDeliveryDays: 5,
    maxDeliveryDays: 7,
  };

  const mockRate = {
    id: 'sr-1',
    shippingMethodId: 'sm-1',
    shippingZoneId: 'sz-1',
    price: 599,
    currencyCode: 'USD',
  };

  const mockQuote = {
    methodId: 'sm-1',
    methodName: 'Standard Shipping',
    price: 599,
    currencyCode: 'USD',
    estimatedDays: '5-7',
  };

  const mockFulfillment = {
    id: 'ful-1',
    orderId: '550e8400-e29b-41d4-a716-446655440000',
    status: 'PENDING',
    items: [{ orderItemId: 'oi-1', quantity: 2 }],
  };

  beforeEach(() => {
    zones = {
      findAll: jest.fn(),
      create: jest.fn(),
    } as unknown as jest.Mocked<ShippingZonesService>;

    methods = {
      findAll: jest.fn(),
      create: jest.fn(),
    } as unknown as jest.Mocked<ShippingMethodsService>;

    rates = {
      findAll: jest.fn(),
      create: jest.fn(),
      getAvailableRates: jest.fn(),
    } as unknown as jest.Mocked<ShippingRatesService>;

    fulfillments = {
      create: jest.fn(),
      updateStatus: jest.fn(),
      addTracking: jest.fn(),
      findByOrderId: jest.fn(),
    } as unknown as jest.Mocked<FulfillmentsService>;

    mockAdapter = createMockCarrierAdapter();
    carrierRegistry = {
      get: jest.fn().mockReturnValue(mockAdapter),
      has: jest.fn().mockReturnValue(true),
    } as jest.Mocked<CarrierProviderRegistry>;

    resolver = new ShippingResolver(zones, methods, rates, fulfillments, carrierRegistry);
  });

  // ── availableShippingMethods query ────────────────────────

  describe('availableShippingMethods', () => {
    it('returns available shipping methods for valid input', async () => {
      rates.getAvailableRates.mockResolvedValue([mockQuote as never]);

      const result = await resolver.availableShippingMethods('US', 5000, 'USD', undefined);

      expect(rates.getAvailableRates).toHaveBeenCalledWith('US', undefined, 5000, 'USD', undefined);
      expect(result).toEqual([mockQuote]);
    });

    it('passes stateCode when provided', async () => {
      rates.getAvailableRates.mockResolvedValue([]);

      await resolver.availableShippingMethods('US', 5000, 'USD', 'CA');

      expect(rates.getAvailableRates).toHaveBeenCalledWith('US', 'CA', 5000, 'USD', undefined);
    });

    it('returns empty array for invalid country code length', async () => {
      const result = await resolver.availableShippingMethods('USA', 5000, 'USD', undefined);

      expect(result).toEqual([]);
      expect(rates.getAvailableRates).not.toHaveBeenCalled();
    });

    it('returns empty array for invalid currency code length', async () => {
      const result = await resolver.availableShippingMethods('US', 5000, 'US', undefined);

      expect(result).toEqual([]);
      expect(rates.getAvailableRates).not.toHaveBeenCalled();
    });

    it('returns empty array for negative subtotal', async () => {
      const result = await resolver.availableShippingMethods('US', -100, 'USD', undefined);

      expect(result).toEqual([]);
      expect(rates.getAvailableRates).not.toHaveBeenCalled();
    });
  });

  // ── shippingZones query ───────────────────────────────────

  describe('shippingZones', () => {
    it('returns all shipping zones', async () => {
      zones.findAll.mockResolvedValue([mockZone as never]);

      const result = await resolver.shippingZones();

      expect(zones.findAll).toHaveBeenCalled();
      expect(result).toEqual([mockZone]);
    });
  });

  // ── shippingMethods query ─────────────────────────────────

  describe('shippingMethods', () => {
    it('returns all shipping methods', async () => {
      methods.findAll.mockResolvedValue([mockMethod as never]);

      const result = await resolver.shippingMethods();

      expect(methods.findAll).toHaveBeenCalled();
      expect(result).toEqual([mockMethod]);
    });
  });

  // ── shippingRates query ───────────────────────────────────

  describe('shippingRates', () => {
    it('returns all shipping rates', async () => {
      rates.findAll.mockResolvedValue([mockRate as never]);

      const result = await resolver.shippingRates();

      expect(rates.findAll).toHaveBeenCalled();
      expect(result).toEqual([mockRate]);
    });
  });

  // ── searchCarrierCities query ──────────────────────────────

  describe('searchCarrierCities', () => {
    it('returns cities from carrier adapter', async () => {
      const cities = [
        { ref: 'ref-1', name: 'Kyiv', area: 'Kyivska' },
        { ref: 'ref-2', name: 'Odesa', area: 'Odeska' },
      ];
      mockAdapter.searchCities.mockResolvedValue(cities);

      const result = await resolver.searchCarrierCities({
        carrier: 'nova-poshta',
        query: 'Ky',
      } as never);

      expect(carrierRegistry.get).toHaveBeenCalledWith('nova-poshta');
      expect(mockAdapter.searchCities).toHaveBeenCalledWith('Ky');
      expect(result).toEqual(cities);
    });

    it('returns empty array for invalid input', async () => {
      const result = await resolver.searchCarrierCities({
        carrier: '',
        query: 'Ky',
      } as never);

      expect(result).toEqual([]);
      expect(carrierRegistry.get).not.toHaveBeenCalled();
    });

    it('returns empty array for unknown carrier', async () => {
      carrierRegistry.has.mockReturnValue(false);

      const result = await resolver.searchCarrierCities({
        carrier: 'unknown-carrier',
        query: 'Ky',
      } as never);

      expect(result).toEqual([]);
      expect(carrierRegistry.get).not.toHaveBeenCalled();
    });
  });

  // ── searchCarrierWarehouses query ──────────────────────────

  describe('searchCarrierWarehouses', () => {
    it('returns warehouses from carrier adapter', async () => {
      const warehouses = [
        { ref: 'wh-1', description: 'Warehouse #1', number: 1, cityRef: 'city-1' },
      ];
      mockAdapter.searchWarehouses.mockResolvedValue(warehouses);

      const result = await resolver.searchCarrierWarehouses({
        carrier: 'nova-poshta',
        cityRef: 'city-1',
      } as never);

      expect(mockAdapter.searchWarehouses).toHaveBeenCalledWith('city-1', undefined);
      expect(result).toEqual(warehouses);
    });

    it('passes query when provided', async () => {
      mockAdapter.searchWarehouses.mockResolvedValue([]);

      await resolver.searchCarrierWarehouses({
        carrier: 'nova-poshta',
        cityRef: 'city-1',
        query: 'central',
      } as never);

      expect(mockAdapter.searchWarehouses).toHaveBeenCalledWith('city-1', 'central');
    });

    it('returns empty array for invalid input', async () => {
      const result = await resolver.searchCarrierWarehouses({
        carrier: 'nova-poshta',
        cityRef: '',
      } as never);

      expect(result).toEqual([]);
      expect(carrierRegistry.get).not.toHaveBeenCalled();
    });

    it('returns empty array for unknown carrier', async () => {
      carrierRegistry.has.mockReturnValue(false);

      const result = await resolver.searchCarrierWarehouses({
        carrier: 'unknown-carrier',
        cityRef: 'city-1',
      } as never);

      expect(result).toEqual([]);
      expect(carrierRegistry.get).not.toHaveBeenCalled();
    });
  });

  // ── getCarrierRates query ──────────────────────────────────

  describe('getCarrierRates', () => {
    it('returns rates from carrier adapter', async () => {
      const carrierRates = [
        {
          cost: 5550,
          estimatedDays: 2,
          serviceType: 'WarehouseWarehouse',
          description: 'Standard',
        },
      ];
      mockAdapter.getRates.mockResolvedValue(carrierRates);

      const result = await resolver.getCarrierRates({
        carrier: 'nova-poshta',
        citySenderRef: 'city-sender',
        cityRecipientRef: 'city-recipient',
        weight: 2.5,
        cost: 100000,
      } as never);

      expect(mockAdapter.getRates).toHaveBeenCalledWith({
        citySenderRef: 'city-sender',
        cityRecipientRef: 'city-recipient',
        weight: 2.5,
        cost: 100000,
        seatsAmount: undefined,
      });
      expect(result).toEqual(carrierRates);
    });

    it('returns empty array for invalid input', async () => {
      const result = await resolver.getCarrierRates({
        carrier: 'nova-poshta',
        citySenderRef: '',
        cityRecipientRef: 'city-2',
        weight: 1,
        cost: 5000,
      } as never);

      expect(result).toEqual([]);
    });
  });

  // ── trackShipment query ────────────────────────────────────

  describe('trackShipment', () => {
    it('returns tracking result from carrier adapter', async () => {
      const trackingResult = {
        status: 'Delivered',
        statusCode: 9,
        deliveryDate: '2025-01-15',
        receivedBy: 'John Doe',
      };
      mockAdapter.trackShipment.mockResolvedValue(trackingResult);

      const result = await resolver.trackShipment('nova-poshta', '20450000012345');

      expect(carrierRegistry.get).toHaveBeenCalledWith('nova-poshta');
      expect(mockAdapter.trackShipment).toHaveBeenCalledWith('20450000012345');
      expect(result).toEqual(trackingResult);
    });

    it('throws CarrierError for invalid parameters', async () => {
      await expect(resolver.trackShipment('', '20450000012345')).rejects.toThrow(CarrierError);
    });
  });

  // ── createShipment mutation ────────────────────────────────

  describe('createShipment', () => {
    const validInput = {
      carrier: 'nova-poshta',
      recipientName: 'John Doe',
      recipientPhone: '+380501234567',
      cityRecipientRef: 'city-1',
      warehouseRecipientRef: 'wh-1',
      weight: 1.5,
      cost: 50000,
      description: 'Test parcel',
      payerType: 'Sender',
    };

    it('returns shipment result on success', async () => {
      mockAdapter.createShipment.mockResolvedValue({
        trackingNumber: '20450000012345',
        estimatedDeliveryDate: '2025-01-15',
        cost: 5550,
      });

      const result = await resolver.createShipment(validInput as never);

      expect(result).toEqual(expect.objectContaining({ trackingNumber: '20450000012345' }));
    });

    it('returns validation error for invalid payerType', async () => {
      const result = await resolver.createShipment({
        ...validInput,
        payerType: 'InvalidType',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('returns validation error for empty recipientName', async () => {
      const result = await resolver.createShipment({
        ...validInput,
        recipientName: '',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('returns NOT_FOUND on CarrierError from adapter', async () => {
      mockAdapter.createShipment.mockRejectedValue(new CarrierError('API key not configured'));

      const result = await resolver.createShipment(validInput as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'API key not configured',
          code: 'NOT_FOUND',
          entity: 'Carrier',
          entityId: 'nova-poshta',
        }),
      );
    });

    it('rethrows non-CarrierError', async () => {
      mockAdapter.createShipment.mockRejectedValue(new Error('Network error'));

      await expect(resolver.createShipment(validInput as never)).rejects.toThrow('Network error');
    });
  });

  // ── createShippingZone mutation ───────────────────────────

  describe('createShippingZone', () => {
    it('returns shipping zone on valid input', async () => {
      zones.create.mockResolvedValue(mockZone as never);

      const result = await resolver.createShippingZone({
        name: 'US Zone',
        countryCodes: ['US'],
      } as never);

      expect(result).toEqual(expect.objectContaining({ shippingZone: mockZone }));
    });

    it('returns validation error for empty name', async () => {
      const result = await resolver.createShippingZone({
        name: '',
        countryCodes: ['US'],
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([expect.objectContaining({ field: 'name' })]),
        }),
      );
      expect(zones.create).not.toHaveBeenCalled();
    });

    it('returns validation error for empty countryCodes array', async () => {
      const result = await resolver.createShippingZone({
        name: 'Zone',
        countryCodes: [],
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('returns validation error for invalid country code length', async () => {
      const result = await resolver.createShippingZone({
        name: 'Zone',
        countryCodes: ['USA'],
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });
  });

  // ── createShippingMethod mutation ─────────────────────────

  describe('createShippingMethod', () => {
    it('returns shipping method on valid input', async () => {
      methods.create.mockResolvedValue(mockMethod as never);

      const result = await resolver.createShippingMethod({
        name: 'Standard Shipping',
      } as never);

      expect(result).toEqual(expect.objectContaining({ shippingMethod: mockMethod }));
    });

    it('returns validation error for empty name', async () => {
      const result = await resolver.createShippingMethod({
        name: '',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
      expect(methods.create).not.toHaveBeenCalled();
    });

    it('returns validation error when minDeliveryDays > maxDeliveryDays', async () => {
      const result = await resolver.createShippingMethod({
        name: 'Express',
        minDeliveryDays: 10,
        maxDeliveryDays: 5,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('accepts valid delivery days range', async () => {
      methods.create.mockResolvedValue(mockMethod as never);

      const result = await resolver.createShippingMethod({
        name: 'Express',
        minDeliveryDays: 1,
        maxDeliveryDays: 3,
      } as never);

      expect(result).toEqual(expect.objectContaining({ shippingMethod: mockMethod }));
    });
  });

  // ── createShippingRate mutation ────────────────────────────

  describe('createShippingRate', () => {
    it('returns shipping rate on valid input', async () => {
      rates.create.mockResolvedValue(mockRate as never);

      const result = await resolver.createShippingRate({
        shippingMethodId: '550e8400-e29b-41d4-a716-446655440000',
        shippingZoneId: '550e8400-e29b-41d4-a716-446655440001',
        price: 599,
        currencyCode: 'USD',
      } as never);

      expect(result).toEqual(expect.objectContaining({ shippingRate: mockRate }));
    });

    it('returns validation error for non-UUID shippingMethodId', async () => {
      const result = await resolver.createShippingRate({
        shippingMethodId: 'not-uuid',
        shippingZoneId: '550e8400-e29b-41d4-a716-446655440001',
        price: 599,
        currencyCode: 'USD',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
      expect(rates.create).not.toHaveBeenCalled();
    });

    it('returns validation error for negative price', async () => {
      const result = await resolver.createShippingRate({
        shippingMethodId: '550e8400-e29b-41d4-a716-446655440000',
        shippingZoneId: '550e8400-e29b-41d4-a716-446655440001',
        price: -100,
        currencyCode: 'USD',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('returns validation error when minOrderAmount > maxOrderAmount', async () => {
      const result = await resolver.createShippingRate({
        shippingMethodId: '550e8400-e29b-41d4-a716-446655440000',
        shippingZoneId: '550e8400-e29b-41d4-a716-446655440001',
        price: 599,
        currencyCode: 'USD',
        minOrderAmount: 10000,
        maxOrderAmount: 5000,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('returns validation error for invalid currency code', async () => {
      const result = await resolver.createShippingRate({
        shippingMethodId: '550e8400-e29b-41d4-a716-446655440000',
        shippingZoneId: '550e8400-e29b-41d4-a716-446655440001',
        price: 599,
        currencyCode: 'US',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });
  });

  // ── createFulfillment mutation ────────────────────────────

  describe('createFulfillment', () => {
    it('returns fulfillment on valid input', async () => {
      fulfillments.create.mockResolvedValue(mockFulfillment as never);

      const result = await resolver.createFulfillment({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        items: [
          {
            orderItemId: '550e8400-e29b-41d4-a716-446655440001',
            quantity: 2,
          },
        ],
      } as never);

      expect(result).toEqual(expect.objectContaining({ fulfillment: mockFulfillment }));
    });

    it('returns validation error for non-UUID orderId', async () => {
      const result = await resolver.createFulfillment({
        orderId: 'not-uuid',
        items: [
          {
            orderItemId: '550e8400-e29b-41d4-a716-446655440001',
            quantity: 2,
          },
        ],
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
      expect(fulfillments.create).not.toHaveBeenCalled();
    });

    it('returns validation error for empty items array', async () => {
      const result = await resolver.createFulfillment({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        items: [],
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('returns validation error for non-positive quantity', async () => {
      const result = await resolver.createFulfillment({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        items: [
          {
            orderItemId: '550e8400-e29b-41d4-a716-446655440001',
            quantity: 0,
          },
        ],
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('returns NOT_FOUND on FulfillmentError from service', async () => {
      fulfillments.create.mockRejectedValue(
        new FulfillmentError('Order 550e8400-e29b-41d4-a716-446655440000 not found'),
      );

      const result = await resolver.createFulfillment({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        items: [
          {
            orderItemId: '550e8400-e29b-41d4-a716-446655440001',
            quantity: 2,
          },
        ],
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Order 550e8400-e29b-41d4-a716-446655440000 not found',
          code: 'NOT_FOUND',
          entity: 'Order',
          entityId: '550e8400-e29b-41d4-a716-446655440000',
        }),
      );
    });

    it('rethrows non-FulfillmentError', async () => {
      fulfillments.create.mockRejectedValue(new Error('DB connection lost'));

      await expect(
        resolver.createFulfillment({
          orderId: '550e8400-e29b-41d4-a716-446655440000',
          items: [
            {
              orderItemId: '550e8400-e29b-41d4-a716-446655440001',
              quantity: 2,
            },
          ],
        } as never),
      ).rejects.toThrow('DB connection lost');
    });
  });

  // ── updateFulfillmentStatus mutation ──────────────────────

  describe('updateFulfillmentStatus', () => {
    it('returns updated fulfillment on success', async () => {
      const shipped = { ...mockFulfillment, status: 'SHIPPED' };
      fulfillments.updateStatus.mockResolvedValue(shipped as never);

      const result = await resolver.updateFulfillmentStatus('ful-1', 'SHIPPED' as never);

      expect(fulfillments.updateStatus).toHaveBeenCalledWith('ful-1', 'SHIPPED');
      expect(result).toEqual(expect.objectContaining({ fulfillment: shipped }));
    });

    it('returns NOT_FOUND when fulfillment does not exist', async () => {
      fulfillments.updateStatus.mockResolvedValue(null);

      const result = await resolver.updateFulfillmentStatus('missing', 'SHIPPED' as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Fulfillment not found',
          code: 'NOT_FOUND',
          entity: 'Fulfillment',
          entityId: 'missing',
        }),
      );
    });

    it('returns NOT_FOUND on FulfillmentError (invalid transition)', async () => {
      fulfillments.updateStatus.mockRejectedValue(
        new FulfillmentError('Cannot transition fulfillment from DELIVERED to PROCESSING'),
      );

      const result = await resolver.updateFulfillmentStatus('ful-1', 'PROCESSING' as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Cannot transition fulfillment from DELIVERED to PROCESSING',
          code: 'NOT_FOUND',
          entity: 'Fulfillment',
          entityId: 'ful-1',
        }),
      );
    });

    it('rethrows non-FulfillmentError', async () => {
      fulfillments.updateStatus.mockRejectedValue(new Error('Timeout'));

      await expect(resolver.updateFulfillmentStatus('ful-1', 'SHIPPED' as never)).rejects.toThrow(
        'Timeout',
      );
    });
  });
});
