import { CustomerPreferencesService } from './customer-preferences.service';
import { PrismaService } from '../../../common/database/prisma.service';

describe('CustomerPreferencesService', () => {
  let service: CustomerPreferencesService;
  let prisma: jest.Mocked<PrismaService>;

  const mockPreference = {
    id: 'pref-1',
    customerId: 'cust-1',
    locale: 'en-US',
    currencyCode: 'USD',
    marketingOptIn: false,
    preferencesJson: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      customerPreference: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    service = new CustomerPreferencesService(prisma);
  });

  describe('get', () => {
    it('should return preferences for customer', async () => {
      (prisma.customerPreference.findUnique as jest.Mock).mockResolvedValue(mockPreference);

      const result = await service.get('cust-1');
      expect(result).toEqual(mockPreference);
      expect(prisma.customerPreference.findUnique).toHaveBeenCalledWith({
        where: { customerId: 'cust-1' },
      });
    });

    it('should return null if no preferences set', async () => {
      (prisma.customerPreference.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.get('cust-1');
      expect(result).toBeNull();
    });
  });

  describe('upsert', () => {
    it('should create preferences if not exist', async () => {
      (prisma.customerPreference.upsert as jest.Mock).mockResolvedValue(mockPreference);

      const result = await service.upsert('cust-1', { locale: 'en-US' });
      expect(result).toEqual(mockPreference);
      expect(prisma.customerPreference.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { customerId: 'cust-1' },
        }),
      );
    });

    it('should update existing preferences', async () => {
      const updated = { ...mockPreference, locale: 'de-DE', marketingOptIn: true };
      (prisma.customerPreference.upsert as jest.Mock).mockResolvedValue(updated);

      const result = await service.upsert('cust-1', { locale: 'de-DE', marketingOptIn: true });
      expect(result.locale).toBe('de-DE');
      expect(result.marketingOptIn).toBe(true);
    });
  });
});
