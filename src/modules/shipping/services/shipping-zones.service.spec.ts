import { ShippingZonesService } from './shipping-zones.service';
import { PrismaService } from '../../../common/database/prisma.service';

describe('ShippingZonesService', () => {
  let service: ShippingZonesService;
  let prisma: jest.Mocked<PrismaService>;

  beforeEach(() => {
    prisma = {
      shippingZone: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    service = new ShippingZonesService(prisma);
  });

  describe('findAll', () => {
    it('should return all shipping zones ordered by name', async () => {
      const mockZones = [
        { id: 'zone-1', name: 'Europe', countryCodes: ['DE', 'FR'] },
        { id: 'zone-2', name: 'US', countryCodes: ['US'] },
      ];
      (prisma.shippingZone.findMany as jest.Mock).mockResolvedValue(mockZones);

      const result = await service.findAll();

      expect(result).toEqual(mockZones);
      expect(prisma.shippingZone.findMany).toHaveBeenCalledWith({
        orderBy: { name: 'asc' },
      });
    });
  });

  describe('findById', () => {
    it('should return a shipping zone by ID', async () => {
      const mockZone = { id: 'zone-1', name: 'Europe' };
      (prisma.shippingZone.findUnique as jest.Mock).mockResolvedValue(mockZone);

      const result = await service.findById('zone-1');

      expect(result).toEqual(mockZone);
      expect(prisma.shippingZone.findUnique).toHaveBeenCalledWith({
        where: { id: 'zone-1' },
      });
    });

    it('should return null when zone is not found', async () => {
      (prisma.shippingZone.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.findById('nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('should create a new shipping zone', async () => {
      const input = {
        name: 'North America',
        countryCodes: ['US', 'CA'],
        stateCodes: [],
        postalCodePatterns: [],
      };
      const created = { id: 'zone-new', ...input };
      (prisma.shippingZone.create as jest.Mock).mockResolvedValue(created);

      const result = await service.create(input);

      expect(result).toEqual(created);
      expect(prisma.shippingZone.create).toHaveBeenCalledWith({ data: input });
    });
  });

  describe('findMatchingZones', () => {
    const zones = [
      { id: 'zone-1', name: 'All US', countryCodes: ['US'], stateCodes: [] },
      { id: 'zone-2', name: 'CA Only', countryCodes: ['US'], stateCodes: ['CA'] },
      { id: 'zone-3', name: 'NY Only', countryCodes: ['US'], stateCodes: ['NY'] },
    ];

    it('should return all zones matching country code when no stateCode given', async () => {
      (prisma.shippingZone.findMany as jest.Mock).mockResolvedValue(zones);

      const result = await service.findMatchingZones('US');

      expect(result).toEqual(zones);
    });

    it('should filter by stateCode when provided', async () => {
      (prisma.shippingZone.findMany as jest.Mock).mockResolvedValue(zones);

      const result = await service.findMatchingZones('US', 'CA');

      // zone-1 has no stateCodes (matches all), zone-2 has CA (matches), zone-3 has NY (no match)
      expect(result).toHaveLength(2);
      expect(result.map((z: any) => z.id)).toEqual(['zone-1', 'zone-2']);
    });

    it('should return empty array when no zones match the country', async () => {
      (prisma.shippingZone.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.findMatchingZones('JP');

      expect(result).toEqual([]);
    });
  });
});
