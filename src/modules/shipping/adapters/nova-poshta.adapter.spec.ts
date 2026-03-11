import { NovaPoshtaAdapter } from './nova-poshta.adapter';
import { CarrierError } from '../../../common/errors/carrier.error';
import type { AppConfigService } from '../../../common/config/config.service';

const API_URL = 'https://api.novaposhta.ua/v2.0/json/';
const API_KEY = 'test-api-key';
const SENDER_REF = 'sender-ref-123';

function createMockConfig(
  overrides: Partial<Record<string, unknown>> = {},
): jest.Mocked<AppConfigService> {
  const values: Record<string, unknown> = {
    NOVA_POSHTA_API_KEY: API_KEY,
    NOVA_POSHTA_API_URL: API_URL,
    NOVA_POSHTA_SENDER_REF: SENDER_REF,
    ...overrides,
  };

  return {
    get: jest.fn((key: string) => values[key]),
  } as unknown as jest.Mocked<AppConfigService>;
}

function mockFetchSuccess<T>(data: T[], success = true) {
  return jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ success, data, errors: [], warnings: [] }),
    text: async () => '',
  } as Response);
}

function mockFetchHttpError(status: number, text: string) {
  return jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: false,
    status,
    text: async () => text,
  } as Response);
}

describe('NovaPoshtaAdapter', () => {
  let adapter: NovaPoshtaAdapter;
  let config: jest.Mocked<AppConfigService>;

  beforeEach(() => {
    jest.restoreAllMocks();
    config = createMockConfig();
    adapter = new NovaPoshtaAdapter(config);
  });

  it('should have carrierName "nova-poshta"', () => {
    expect(adapter.carrierName).toBe('nova-poshta');
  });

  // ── API key validation ──────────────────────────────────────

  describe('missing API key', () => {
    it('throws CarrierError when API key is not configured', async () => {
      config = createMockConfig({ NOVA_POSHTA_API_KEY: undefined });
      adapter = new NovaPoshtaAdapter(config);

      await expect(adapter.searchCities('Kyiv')).rejects.toThrow(CarrierError);
      await expect(adapter.searchCities('Kyiv')).rejects.toThrow(
        'Nova Poshta API key is not configured',
      );
    });
  });

  // ── searchCities ────────────────────────────────────────────

  describe('searchCities', () => {
    it('returns mapped cities on success', async () => {
      const fetchSpy = mockFetchSuccess([
        { Ref: 'ref-1', Description: 'Kyiv', AreaDescription: 'Kyivska' },
        { Ref: 'ref-2', Description: 'Odesa', AreaDescription: 'Odeska' },
      ]);

      const result = await adapter.searchCities('Ky');

      expect(fetchSpy).toHaveBeenCalledWith(
        API_URL,
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"modelName":"Address"'),
        }),
      );
      expect(result).toEqual([
        { ref: 'ref-1', name: 'Kyiv', area: 'Kyivska' },
        { ref: 'ref-2', name: 'Odesa', area: 'Odeska' },
      ]);
    });

    it('throws CarrierError on API error response', async () => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: true,
        json: async () => ({
          success: false,
          data: [],
          errors: ['Invalid API key'],
          warnings: [],
        }),
      } as Response);

      await expect(adapter.searchCities('Ky')).rejects.toThrow(CarrierError);
      await expect(adapter.searchCities('Ky')).rejects.toThrow('Invalid API key');
    });

    it('throws CarrierError on HTTP error', async () => {
      mockFetchHttpError(500, 'Internal Server Error');

      await expect(adapter.searchCities('Ky')).rejects.toThrow(CarrierError);
      await expect(adapter.searchCities('Ky')).rejects.toThrow('Nova Poshta API error (500)');
    });

    it('throws CarrierError on network error', async () => {
      jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network failed'));

      await expect(adapter.searchCities('Ky')).rejects.toThrow(CarrierError);
      await expect(adapter.searchCities('Ky')).rejects.toThrow('Network failed');
    });
  });

  // ── searchWarehouses ────────────────────────────────────────

  describe('searchWarehouses', () => {
    it('returns mapped warehouses on success', async () => {
      mockFetchSuccess([
        { Ref: 'wh-1', Description: 'Warehouse #1', Number: '1', CityRef: 'city-1' },
        { Ref: 'wh-2', Description: 'Warehouse #2', Number: '2', CityRef: 'city-1' },
      ]);

      const result = await adapter.searchWarehouses('city-1');

      expect(result).toEqual([
        { ref: 'wh-1', description: 'Warehouse #1', number: 1, cityRef: 'city-1' },
        { ref: 'wh-2', description: 'Warehouse #2', number: 2, cityRef: 'city-1' },
      ]);
    });

    it('passes query parameter when provided', async () => {
      const fetchSpy = mockFetchSuccess([]);

      await adapter.searchWarehouses('city-1', 'central');

      const body = JSON.parse(
        (fetchSpy.mock.calls[0]![1] as RequestInit).body as string,
      );
      expect(body.methodProperties.FindByString).toBe('central');
    });

    it('omits FindByString when query is not provided', async () => {
      const fetchSpy = mockFetchSuccess([]);

      await adapter.searchWarehouses('city-1');

      const body = JSON.parse(
        (fetchSpy.mock.calls[0]![1] as RequestInit).body as string,
      );
      expect(body.methodProperties.FindByString).toBeUndefined();
    });
  });

  // ── getRates ────────────────────────────────────────────────

  describe('getRates', () => {
    it('returns mapped rates on success', async () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 2);
      const dateStr = tomorrow.toISOString().split('T')[0]!;

      mockFetchSuccess([
        {
          Cost: 55.5,
          EstimatedDeliveryDate: dateStr,
          ServiceType: 'WarehouseWarehouse',
          Description: 'Standard delivery',
        },
      ]);

      const result = await adapter.getRates({
        citySenderRef: 'city-sender',
        cityRecipientRef: 'city-recipient',
        weight: 2.5,
        cost: 100000,
        seatsAmount: 1,
      });

      expect(result).toHaveLength(1);
      expect(result[0]!.cost).toBe(5550);
      expect(result[0]!.serviceType).toBe('WarehouseWarehouse');
    });

    it('converts cost from kopecks to hryvnias for API', async () => {
      const fetchSpy = mockFetchSuccess([]);

      await adapter.getRates({
        citySenderRef: 'city-sender',
        cityRecipientRef: 'city-recipient',
        weight: 1,
        cost: 50000,
      }).catch(() => {});

      const body = JSON.parse(
        (fetchSpy.mock.calls[0]![1] as RequestInit).body as string,
      );
      expect(body.methodProperties.Cost).toBe('500');
    });
  });

  // ── createShipment ──────────────────────────────────────────

  describe('createShipment', () => {
    const shipmentParams = {
      senderRef: 'sender-1',
      recipientName: 'John Doe',
      recipientPhone: '+380501234567',
      cityRecipientRef: 'city-1',
      warehouseRecipientRef: 'wh-1',
      weight: 1.5,
      cost: 50000,
      description: 'Test parcel',
      payerType: 'Sender' as const,
    };

    it('returns shipment result on success', async () => {
      mockFetchSuccess([
        {
          Ref: 'doc-ref',
          IntDocNumber: '20450000012345',
          CostOnSite: 55.5,
          EstimatedDeliveryDate: '2025-01-15',
        },
      ]);

      const result = await adapter.createShipment(shipmentParams);

      expect(result).toEqual({
        trackingNumber: '20450000012345',
        estimatedDeliveryDate: '2025-01-15',
        cost: 5550,
      });
    });

    it('falls back to NOVA_POSHTA_SENDER_REF when senderRef is empty', async () => {
      const fetchSpy = mockFetchSuccess([
        {
          Ref: 'doc-ref',
          IntDocNumber: '20450000012345',
          CostOnSite: 55.5,
          EstimatedDeliveryDate: '2025-01-15',
        },
      ]);

      await adapter.createShipment({ ...shipmentParams, senderRef: '' });

      const body = JSON.parse(
        (fetchSpy.mock.calls[0]![1] as RequestInit).body as string,
      );
      expect(body.methodProperties.Sender).toBe(SENDER_REF);
    });

    it('throws CarrierError when senderRef is empty and config is not set', async () => {
      config = createMockConfig({ NOVA_POSHTA_SENDER_REF: undefined });
      adapter = new NovaPoshtaAdapter(config);

      await expect(
        adapter.createShipment({ ...shipmentParams, senderRef: '' }),
      ).rejects.toThrow(CarrierError);
      await expect(
        adapter.createShipment({ ...shipmentParams, senderRef: '' }),
      ).rejects.toThrow('sender ref is not configured');
    });

    it('throws CarrierError when API returns empty data', async () => {
      mockFetchSuccess([]);

      await expect(adapter.createShipment(shipmentParams)).rejects.toThrow(
        'empty response',
      );
    });
  });

  // ── trackShipment ───────────────────────────────────────────

  describe('trackShipment', () => {
    it('returns tracking result on success', async () => {
      mockFetchSuccess([
        {
          Status: 'Delivered',
          StatusCode: '9',
          ActualDeliveryDate: '2025-01-15',
          RecipientFullName: 'John Doe',
        },
      ]);

      const result = await adapter.trackShipment('20450000012345');

      expect(result).toEqual({
        status: 'Delivered',
        statusCode: 9,
        deliveryDate: '2025-01-15',
        receivedBy: 'John Doe',
      });
    });

    it('returns undefined for optional fields when not present', async () => {
      mockFetchSuccess([
        {
          Status: 'In transit',
          StatusCode: '5',
          ActualDeliveryDate: '',
          RecipientFullName: '',
        },
      ]);

      const result = await adapter.trackShipment('20450000012345');

      expect(result.deliveryDate).toBeUndefined();
      expect(result.receivedBy).toBeUndefined();
    });

    it('throws CarrierError when tracking data is empty', async () => {
      mockFetchSuccess([]);

      await expect(adapter.trackShipment('invalid')).rejects.toThrow(
        'Tracking info not found',
      );
    });
  });
});
