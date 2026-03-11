import { ShippingRatesService } from './shipping-rates.service';
import { ShippingZonesService } from './shipping-zones.service';
import { PrismaService } from '../../../common/database/prisma.service';

describe('ShippingRatesService', () => {
  let service: ShippingRatesService;
  let prisma: jest.Mocked<PrismaService>;
  let zonesService: jest.Mocked<ShippingZonesService>;

  const mockZone = {
    id: 'zone-1',
    name: 'North America',
    countryCodes: ['US', 'CA'],
    stateCodes: [],
    postalCodePatterns: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockMethod = {
    id: 'method-1',
    name: 'Standard Shipping',
    description: 'Delivered in 5-7 business days',
    carrier: 'UPS',
    isActive: true,
    minDeliveryDays: 5,
    maxDeliveryDays: 7,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockRate = {
    id: 'rate-1',
    shippingMethodId: 'method-1',
    shippingZoneId: 'zone-1',
    minOrderAmount: null as number | null,
    maxOrderAmount: null as number | null,
    price: 999,
    currencyCode: 'USD',
    createdAt: new Date(),
    updatedAt: new Date(),
    shippingMethod: mockMethod,
  };

  beforeEach(() => {
    prisma = {
      shippingRate: {
        findMany: jest.fn(),
        create: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    zonesService = {
      findMatchingZones: jest.fn(),
    } as unknown as jest.Mocked<ShippingZonesService>;

    service = new ShippingRatesService(prisma, zonesService);
  });

  describe('getAvailableRates', () => {
    it('should return quotes for matching zones and rates', async () => {
      (zonesService.findMatchingZones as jest.Mock).mockResolvedValue([mockZone]);
      (prisma.shippingRate.findMany as jest.Mock).mockResolvedValue([mockRate]);

      const result = await service.getAvailableRates('US', undefined, 5000, 'USD');

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        shippingMethodId: 'method-1',
        name: 'Standard Shipping',
        description: 'Delivered in 5-7 business days',
        carrier: 'UPS',
        price: 999,
        currencyCode: 'USD',
        minDeliveryDays: 5,
        maxDeliveryDays: 7,
      });
      expect(zonesService.findMatchingZones).toHaveBeenCalledWith('US', undefined);
      expect(prisma.shippingRate.findMany).toHaveBeenCalledWith({
        where: {
          shippingZoneId: { in: ['zone-1'] },
          currencyCode: 'USD',
          shippingMethod: { isActive: true },
          OR: [{ minOrderAmount: null }, { minOrderAmount: { lte: 5000 } }],
        },
        include: { shippingMethod: true },
      });
    });

    it('should return empty array when no zones match', async () => {
      (zonesService.findMatchingZones as jest.Mock).mockResolvedValue([]);

      const result = await service.getAvailableRates('AU', 'NSW', 3000, 'USD');

      expect(result).toHaveLength(0);
      expect(prisma.shippingRate.findMany).not.toHaveBeenCalled();
    });

    it('should filter out rates where subtotal exceeds maxOrderAmount', async () => {
      const rateWithMax = { ...mockRate, maxOrderAmount: 4999 };
      (zonesService.findMatchingZones as jest.Mock).mockResolvedValue([mockZone]);
      (prisma.shippingRate.findMany as jest.Mock).mockResolvedValue([rateWithMax]);

      const result = await service.getAvailableRates('US', undefined, 5000, 'USD');

      expect(result).toHaveLength(0);
    });

    it('should include rates where subtotal is exactly equal to maxOrderAmount', async () => {
      const rateWithMax = { ...mockRate, maxOrderAmount: 5000 };
      (zonesService.findMatchingZones as jest.Mock).mockResolvedValue([mockZone]);
      (prisma.shippingRate.findMany as jest.Mock).mockResolvedValue([rateWithMax]);

      const result = await service.getAvailableRates('US', undefined, 5000, 'USD');

      expect(result).toHaveLength(1);
      expect(result[0].price).toBe(999);
    });

    it('should include rates where maxOrderAmount is null (no upper limit)', async () => {
      const rateNoMax = { ...mockRate, maxOrderAmount: null };
      (zonesService.findMatchingZones as jest.Mock).mockResolvedValue([mockZone]);
      (prisma.shippingRate.findMany as jest.Mock).mockResolvedValue([rateNoMax]);

      const result = await service.getAvailableRates('US', undefined, 99999, 'USD');

      expect(result).toHaveLength(1);
    });

    it('should pick the cheapest rate when multiple rates exist for the same method', async () => {
      const cheapRate = { ...mockRate, id: 'rate-cheap', price: 500, shippingZoneId: 'zone-1' };
      const expensiveRate = {
        ...mockRate,
        id: 'rate-expensive',
        price: 1500,
        shippingZoneId: 'zone-2',
      };
      (zonesService.findMatchingZones as jest.Mock).mockResolvedValue([
        mockZone,
        { ...mockZone, id: 'zone-2', name: 'US West' },
      ]);
      (prisma.shippingRate.findMany as jest.Mock).mockResolvedValue([expensiveRate, cheapRate]);

      const result = await service.getAvailableRates('US', 'CA', 5000, 'USD');

      expect(result).toHaveLength(1);
      expect(result[0].price).toBe(500);
    });

    it('should return one quote per method even when multiple zones apply', async () => {
      const secondZone = { ...mockZone, id: 'zone-2', name: 'US West' };
      const rateZone1 = { ...mockRate, id: 'rate-z1', price: 799, shippingZoneId: 'zone-1' };
      const rateZone2 = { ...mockRate, id: 'rate-z2', price: 999, shippingZoneId: 'zone-2' };
      (zonesService.findMatchingZones as jest.Mock).mockResolvedValue([mockZone, secondZone]);
      (prisma.shippingRate.findMany as jest.Mock).mockResolvedValue([rateZone1, rateZone2]);

      const result = await service.getAvailableRates('US', 'CA', 5000, 'USD');

      expect(result).toHaveLength(1);
      expect(result[0].price).toBe(799);
    });

    it('should return separate quotes for distinct shipping methods', async () => {
      const expressMethod = {
        ...mockMethod,
        id: 'method-2',
        name: 'Express Shipping',
        minDeliveryDays: 1,
        maxDeliveryDays: 2,
      };
      const expressRate = {
        ...mockRate,
        id: 'rate-2',
        shippingMethodId: 'method-2',
        price: 2499,
        shippingMethod: expressMethod,
      };
      (zonesService.findMatchingZones as jest.Mock).mockResolvedValue([mockZone]);
      (prisma.shippingRate.findMany as jest.Mock).mockResolvedValue([mockRate, expressRate]);

      const result = await service.getAvailableRates('US', undefined, 5000, 'USD');

      expect(result).toHaveLength(2);
      const prices = result.map((r) => r.price).sort((a, b) => a - b);
      expect(prices).toEqual([999, 2499]);
    });

    it('should pass stateCode to findMatchingZones when provided', async () => {
      (zonesService.findMatchingZones as jest.Mock).mockResolvedValue([mockZone]);
      (prisma.shippingRate.findMany as jest.Mock).mockResolvedValue([mockRate]);

      await service.getAvailableRates('US', 'CA', 5000, 'USD');

      expect(zonesService.findMatchingZones).toHaveBeenCalledWith('US', 'CA');
    });

    it('should return empty array when all rates are filtered by maxOrderAmount', async () => {
      const rates = [
        { ...mockRate, id: 'rate-a', maxOrderAmount: 1000 },
        { ...mockRate, id: 'rate-b', maxOrderAmount: 2000 },
      ];
      (zonesService.findMatchingZones as jest.Mock).mockResolvedValue([mockZone]);
      (prisma.shippingRate.findMany as jest.Mock).mockResolvedValue(rates);

      const result = await service.getAvailableRates('US', undefined, 5000, 'USD');

      expect(result).toHaveLength(0);
    });

    it('should filter by channel when channelId provided', async () => {
      (zonesService.findMatchingZones as jest.Mock).mockResolvedValue([mockZone]);
      (prisma.shippingRate.findMany as jest.Mock).mockResolvedValue([mockRate]);

      await service.getAvailableRates('US', undefined, 5000, 'USD', 'channel-1');

      expect(prisma.shippingRate.findMany).toHaveBeenCalledWith({
        where: {
          shippingZoneId: { in: ['zone-1'] },
          currencyCode: 'USD',
          shippingMethod: {
            isActive: true,
            salesChannels: { some: { salesChannelId: 'channel-1' } },
          },
          OR: [{ minOrderAmount: null }, { minOrderAmount: { lte: 5000 } }],
        },
        include: { shippingMethod: true },
      });
    });

    it('should not include channel filter when channelId not provided', async () => {
      (zonesService.findMatchingZones as jest.Mock).mockResolvedValue([mockZone]);
      (prisma.shippingRate.findMany as jest.Mock).mockResolvedValue([mockRate]);

      await service.getAvailableRates('US', undefined, 5000, 'USD');

      expect(prisma.shippingRate.findMany).toHaveBeenCalledWith({
        where: {
          shippingZoneId: { in: ['zone-1'] },
          currencyCode: 'USD',
          shippingMethod: { isActive: true },
          OR: [{ minOrderAmount: null }, { minOrderAmount: { lte: 5000 } }],
        },
        include: { shippingMethod: true },
      });
    });
  });
});
