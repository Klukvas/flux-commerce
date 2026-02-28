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

  describe('findById', () => {
    it('should find variant by id', async () => {
      (prisma.productVariant.findFirst as jest.Mock).mockResolvedValue(mockVariant);
      const result = await service.findById('var-1');
      expect(result).toEqual(mockVariant);
      expect(prisma.productVariant.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'var-1', deletedAt: null },
        }),
      );
    });

    it('should return null for non-existent variant', async () => {
      (prisma.productVariant.findFirst as jest.Mock).mockResolvedValue(null);
      const result = await service.findById('missing');
      expect(result).toBeNull();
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

    it('should create variant with option values', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue({ id: 'prod-1' });
      (prisma.productVariant.aggregate as jest.Mock).mockResolvedValue({ _max: { position: 0 } });
      (prisma.productVariant.create as jest.Mock).mockResolvedValue(mockVariant);
      (prisma.variantPrice.createMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.variantOptionValue.createMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.productVariant.findUniqueOrThrow as jest.Mock).mockResolvedValue(mockVariant);

      await service.create('prod-1', {
        sku: 'TSH-BLK-M',
        name: 'Black / Medium',
        prices: [{ currencyCode: 'USD', amount: 2999 }],
        optionValueIds: ['opt-1'],
      });

      expect(prisma.variantOptionValue.createMany).toHaveBeenCalled();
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

    it('should create variant with attributes', async () => {
      const mockDef = { id: 'def-1', name: 'Color', type: 'SELECT', options: [] };
      (prisma as any).attributeDefinition = { findMany: jest.fn().mockResolvedValue([mockDef]) };
      (prisma.product.findFirst as jest.Mock).mockResolvedValue({ id: 'prod-1' });
      (prisma.productVariant.aggregate as jest.Mock).mockResolvedValue({ _max: { position: 0 } });
      (prisma.productVariant.create as jest.Mock).mockResolvedValue(mockVariant);
      (prisma.variantPrice.createMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma as any).variantAttributeValue = {
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
        deleteMany: jest.fn(),
      };
      (prisma.productVariant.findUniqueOrThrow as jest.Mock).mockResolvedValue(mockVariant);

      await service.create('prod-1', {
        sku: 'TSH-BLK-M',
        name: 'Black / Medium',
        prices: [{ currencyCode: 'USD', amount: 2999 }],
        attributes: [{ definitionId: 'def-1', value: 'red' }],
      });

      expect((prisma as any).variantAttributeValue.createMany).toHaveBeenCalled();
    });

    it('should throw on invalid attribute', async () => {
      const mockDef = { id: 'def-1', name: 'Color', type: 'SELECT', options: [] };
      (prisma as any).attributeDefinition = { findMany: jest.fn().mockResolvedValue([mockDef]) };
      (attributeValidation.validate as jest.Mock).mockReturnValue({
        valid: false,
        error: 'Invalid value',
      });
      (prisma.product.findFirst as jest.Mock).mockResolvedValue({ id: 'prod-1' });

      await expect(
        service.create('prod-1', {
          sku: 'TSH-BLK-M',
          name: 'Black / Medium',
          prices: [{ currencyCode: 'USD', amount: 2999 }],
          attributes: [{ definitionId: 'def-1', value: 'bad' }],
        }),
      ).rejects.toThrow('Invalid value for attribute');
    });

    it('should throw when attribute definition not found', async () => {
      (prisma as any).attributeDefinition = { findMany: jest.fn().mockResolvedValue([]) };
      (prisma.product.findFirst as jest.Mock).mockResolvedValue({ id: 'prod-1' });

      await expect(
        service.create('prod-1', {
          sku: 'TSH-BLK-M',
          name: 'Black / Medium',
          prices: [{ currencyCode: 'USD', amount: 2999 }],
          attributes: [{ definitionId: 'missing', value: 'red' }],
        }),
      ).rejects.toThrow('Attribute definition missing not found');
    });
  });

  describe('update', () => {
    it('should update variant fields', async () => {
      (prisma.productVariant.findFirst as jest.Mock).mockResolvedValue(mockVariant);
      (prisma.productVariant.update as jest.Mock).mockResolvedValue({
        ...mockVariant,
        name: 'Updated',
      });
      (prisma.productVariant.findUniqueOrThrow as jest.Mock).mockResolvedValue({
        ...mockVariant,
        name: 'Updated',
      });

      const result = await service.update('var-1', { name: 'Updated' });
      expect(result?.name).toBe('Updated');
    });

    it('should return null for non-existent variant', async () => {
      (prisma.productVariant.findFirst as jest.Mock).mockResolvedValue(null);
      const result = await service.update('missing', { name: 'Updated' });
      expect(result).toBeNull();
    });

    it('should replace prices when provided', async () => {
      (prisma.productVariant.findFirst as jest.Mock).mockResolvedValue(mockVariant);
      (prisma.productVariant.update as jest.Mock).mockResolvedValue(mockVariant);
      (prisma.variantPrice.deleteMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.variantPrice.createMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.productVariant.findUniqueOrThrow as jest.Mock).mockResolvedValue(mockVariant);

      await service.update('var-1', { prices: [{ currencyCode: 'EUR', amount: 3500 }] });
      expect(prisma.variantPrice.deleteMany).toHaveBeenCalledWith({
        where: { variantId: 'var-1' },
      });
      expect(prisma.variantPrice.createMany).toHaveBeenCalled();
    });

    it('should replace option values when provided', async () => {
      (prisma.productVariant.findFirst as jest.Mock).mockResolvedValue(mockVariant);
      (prisma.productVariant.update as jest.Mock).mockResolvedValue(mockVariant);
      (prisma.variantOptionValue.deleteMany as jest.Mock).mockResolvedValue({ count: 0 });
      (prisma.variantOptionValue.createMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.productVariant.findUniqueOrThrow as jest.Mock).mockResolvedValue(mockVariant);

      await service.update('var-1', { optionValueIds: ['opt-1'] });
      expect(prisma.variantOptionValue.deleteMany).toHaveBeenCalledWith({
        where: { variantId: 'var-1' },
      });
      expect(prisma.variantOptionValue.createMany).toHaveBeenCalled();
    });

    it('should replace attributes when provided', async () => {
      const mockDef = { id: 'def-1', name: 'Color', type: 'SELECT', options: [] };
      (prisma as any).attributeDefinition = { findMany: jest.fn().mockResolvedValue([mockDef]) };
      (prisma.productVariant.findFirst as jest.Mock).mockResolvedValue(mockVariant);
      (prisma.productVariant.update as jest.Mock).mockResolvedValue(mockVariant);
      (prisma as any).variantAttributeValue = {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      };
      (prisma.productVariant.findUniqueOrThrow as jest.Mock).mockResolvedValue(mockVariant);

      await service.update('var-1', { attributes: [{ definitionId: 'def-1', value: 'blue' }] });
      expect((prisma as any).variantAttributeValue.deleteMany).toHaveBeenCalledWith({
        where: { variantId: 'var-1' },
      });
      expect((prisma as any).variantAttributeValue.createMany).toHaveBeenCalled();
    });

    it('should update dimensions when provided', async () => {
      (prisma.productVariant.findFirst as jest.Mock).mockResolvedValue(mockVariant);
      (prisma.productVariant.update as jest.Mock).mockResolvedValue(mockVariant);
      (prisma.productVariant.findUniqueOrThrow as jest.Mock).mockResolvedValue(mockVariant);

      await service.update('var-1', {
        dimensions: { length: 10, width: 5, height: 3, unit: 'CM' },
      });
      expect(prisma.productVariant.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            length: 10,
            width: 5,
            height: 3,
            dimensionUnit: 'CM',
          }),
        }),
      );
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
