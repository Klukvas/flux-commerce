import { VariantsService } from './variants.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { AttributeValidationService } from '../../attributes/services/attribute-validation.service';
import { CatalogError } from './categories.service';

describe('VariantsService', () => {
  let service: VariantsService;
  let prisma: jest.Mocked<PrismaService>;
  let attributeValidation: jest.Mocked<AttributeValidationService>;

  const mockVariant = {
    id: 'var-1',
    productId: 'prod-1',
    sku: 'TSH-BLK-M',
    name: 'Black / Medium',
    weight: 200,
    length: null,
    width: null,
    height: null,
    dimensionUnit: null,
    position: 0,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    prices: [
      { id: 'p-1', variantId: 'var-1', currencyCode: 'USD', amount: 2999, priceListId: null },
    ],
    media: [],
    optionValues: [],
    attributeValues: [],
  };

  beforeEach(() => {
    prisma = {
      product: {
        findFirst: jest.fn(),
      },
      productVariant: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        aggregate: jest.fn(),
      },
      variantPrice: {
        createMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      variantOptionValue: {
        createMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      variantAttributeValue: {
        createMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      $transaction: jest.fn((fn) => fn(prisma)),
    } as unknown as jest.Mocked<PrismaService>;

    attributeValidation = {
      validate: jest.fn().mockReturnValue({ valid: true }),
    } as unknown as jest.Mocked<AttributeValidationService>;

    service = new VariantsService(prisma, attributeValidation);
  });

  describe('findByProductId', () => {
    it('should return non-deleted variants ordered by position', async () => {
      (prisma.productVariant.findMany as jest.Mock).mockResolvedValue([mockVariant]);

      const result = await service.findByProductId('prod-1');
      expect(result).toHaveLength(1);
      expect(prisma.productVariant.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { productId: 'prod-1', deletedAt: null },
        }),
      );
    });
  });

  describe('create', () => {
    it('should create variant with prices', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue({ id: 'prod-1' });
      (prisma.productVariant.aggregate as jest.Mock).mockResolvedValue({ _max: { position: 0 } });
      (prisma.productVariant.create as jest.Mock).mockResolvedValue(mockVariant);
      (prisma.variantPrice.createMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.productVariant.findUniqueOrThrow as jest.Mock).mockResolvedValue(mockVariant);

      const result = await service.create('prod-1', {
        sku: 'TSH-BLK-M',
        name: 'Black / Medium',
        prices: [{ currencyCode: 'USD', amount: 2999 }],
      });

      expect(result).toEqual(mockVariant);
    });

    it('should throw if product not found', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(
        service.create('missing', {
          sku: 'TSH-BLK-M',
          name: 'Black / Medium',
          prices: [{ currencyCode: 'USD', amount: 2999 }],
        }),
      ).rejects.toThrow(CatalogError);
    });
  });

  describe('delete', () => {
    it('should soft delete variant', async () => {
      (prisma.productVariant.findFirst as jest.Mock).mockResolvedValue(mockVariant);
      (prisma.productVariant.update as jest.Mock).mockResolvedValue({
        ...mockVariant,
        deletedAt: new Date(),
      });

      const result = await service.delete('var-1');
      expect(result).toBe(true);
    });

    it('should return false for non-existent variant', async () => {
      (prisma.productVariant.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.delete('missing');
      expect(result).toBe(false);
    });
  });
});
