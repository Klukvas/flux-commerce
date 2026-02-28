import { VariantPricesService } from './variant-prices.service';
import { PrismaService } from '../../../common/database/prisma.service';

describe('VariantPricesService', () => {
  let service: VariantPricesService;
  let prisma: jest.Mocked<PrismaService>;

  const mockVariantPrice = {
    id: 'vp-1',
    variantId: 'variant-1',
    currencyCode: 'USD',
    amount: 2999,
    compareAtAmount: null,
    priceListId: null,
  };

  beforeEach(() => {
    prisma = {
      variantPrice: {
        upsert: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        delete: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    service = new VariantPricesService(prisma);
  });

  describe('setPrice', () => {
    it('should upsert a default price (no priceListId)', async () => {
      (prisma.variantPrice.upsert as jest.Mock).mockResolvedValue(mockVariantPrice);

      const result = await service.setPrice({
        variantId: 'variant-1',
        currencyCode: 'USD',
        amount: 2999,
      });

      expect(result).toEqual(mockVariantPrice);
      expect(prisma.variantPrice.upsert).toHaveBeenCalledWith({
        where: {
          variant_price_unique: {
            variantId: 'variant-1',
            currencyCode: 'USD',
            priceListId: null,
          },
        },
        update: {
          amount: 2999,
          compareAtAmount: null,
        },
        create: {
          variantId: 'variant-1',
          currencyCode: 'USD',
          amount: 2999,
          compareAtAmount: undefined,
          priceListId: null,
        },
      });
    });

    it('should upsert a price with priceListId', async () => {
      const listPrice = { ...mockVariantPrice, priceListId: 'pl-1' };
      (prisma.variantPrice.upsert as jest.Mock).mockResolvedValue(listPrice);

      const result = await service.setPrice({
        variantId: 'variant-1',
        currencyCode: 'USD',
        amount: 2499,
        priceListId: 'pl-1',
      });

      expect(result).toEqual(listPrice);
      expect(prisma.variantPrice.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            variant_price_unique: {
              variantId: 'variant-1',
              currencyCode: 'USD',
              priceListId: 'pl-1',
            },
          },
        }),
      );
    });

    it('should set compareAtAmount when provided', async () => {
      const priceWithCompare = { ...mockVariantPrice, compareAtAmount: 3999 };
      (prisma.variantPrice.upsert as jest.Mock).mockResolvedValue(priceWithCompare);

      await service.setPrice({
        variantId: 'variant-1',
        currencyCode: 'USD',
        amount: 2999,
        compareAtAmount: 3999,
      });

      expect(prisma.variantPrice.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: { amount: 2999, compareAtAmount: 3999 },
          create: expect.objectContaining({ compareAtAmount: 3999 }),
        }),
      );
    });
  });

  describe('removePrice', () => {
    it('should remove an existing price and return true', async () => {
      (prisma.variantPrice.findUnique as jest.Mock).mockResolvedValue(mockVariantPrice);
      (prisma.variantPrice.delete as jest.Mock).mockResolvedValue(mockVariantPrice);

      const result = await service.removePrice('variant-1', 'USD');
      expect(result).toBe(true);
      expect(prisma.variantPrice.findUnique).toHaveBeenCalledWith({
        where: {
          variant_price_unique: {
            variantId: 'variant-1',
            currencyCode: 'USD',
            priceListId: null,
          },
        },
      });
      expect(prisma.variantPrice.delete).toHaveBeenCalledWith({
        where: { id: 'vp-1' },
      });
    });

    it('should return false when price does not exist', async () => {
      (prisma.variantPrice.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.removePrice('variant-1', 'EUR');
      expect(result).toBe(false);
      expect(prisma.variantPrice.delete).not.toHaveBeenCalled();
    });

    it('should remove a price-list-specific price', async () => {
      const listPrice = { ...mockVariantPrice, id: 'vp-2', priceListId: 'pl-1' };
      (prisma.variantPrice.findUnique as jest.Mock).mockResolvedValue(listPrice);
      (prisma.variantPrice.delete as jest.Mock).mockResolvedValue(listPrice);

      const result = await service.removePrice('variant-1', 'USD', 'pl-1');
      expect(result).toBe(true);
      expect(prisma.variantPrice.findUnique).toHaveBeenCalledWith({
        where: {
          variant_price_unique: {
            variantId: 'variant-1',
            currencyCode: 'USD',
            priceListId: 'pl-1',
          },
        },
      });
      expect(prisma.variantPrice.delete).toHaveBeenCalledWith({
        where: { id: 'vp-2' },
      });
    });
  });

  describe('resolvePrice', () => {
    it('should return price-list price when priceListId is provided and found', async () => {
      const listPrice = { ...mockVariantPrice, priceListId: 'pl-1', amount: 1999 };
      (prisma.variantPrice.findFirst as jest.Mock).mockResolvedValue(listPrice);

      const result = await service.resolvePrice('variant-1', 'pl-1');
      expect(result).toEqual(listPrice);
      expect(prisma.variantPrice.findFirst).toHaveBeenCalledWith({
        where: {
          variantId: 'variant-1',
          priceListId: 'pl-1',
        },
      });
    });

    it('should fall back to default price when price-list price not found', async () => {
      (prisma.variantPrice.findFirst as jest.Mock)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(mockVariantPrice);

      const result = await service.resolvePrice('variant-1', 'pl-1');
      expect(result).toEqual(mockVariantPrice);
      expect(prisma.variantPrice.findFirst).toHaveBeenCalledTimes(2);
      expect(prisma.variantPrice.findFirst).toHaveBeenLastCalledWith({
        where: {
          variantId: 'variant-1',
          priceListId: null,
        },
      });
    });

    it('should return default price when no priceListId is provided', async () => {
      (prisma.variantPrice.findFirst as jest.Mock).mockResolvedValue(mockVariantPrice);

      const result = await service.resolvePrice('variant-1');
      expect(result).toEqual(mockVariantPrice);
      expect(prisma.variantPrice.findFirst).toHaveBeenCalledTimes(1);
      expect(prisma.variantPrice.findFirst).toHaveBeenCalledWith({
        where: {
          variantId: 'variant-1',
          priceListId: null,
        },
      });
    });

    it('should return null when no price exists at all', async () => {
      (prisma.variantPrice.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.resolvePrice('variant-1');
      expect(result).toBeNull();
    });

    it('should filter by currencyCode when provided', async () => {
      (prisma.variantPrice.findFirst as jest.Mock).mockResolvedValue(mockVariantPrice);

      await service.resolvePrice('variant-1', undefined, 'USD');
      expect(prisma.variantPrice.findFirst).toHaveBeenCalledWith({
        where: {
          variantId: 'variant-1',
          priceListId: null,
          currencyCode: 'USD',
        },
      });
    });

    it('should filter by currencyCode with priceListId override', async () => {
      const listPrice = { ...mockVariantPrice, priceListId: 'pl-1', amount: 1999 };
      (prisma.variantPrice.findFirst as jest.Mock).mockResolvedValue(listPrice);

      await service.resolvePrice('variant-1', 'pl-1', 'EUR');
      expect(prisma.variantPrice.findFirst).toHaveBeenCalledWith({
        where: {
          variantId: 'variant-1',
          priceListId: 'pl-1',
          currencyCode: 'EUR',
        },
      });
    });
  });
});
