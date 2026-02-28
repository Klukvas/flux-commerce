import { ProductsService } from './products.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { AttributeValidationService } from '../../attributes/services/attribute-validation.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CatalogError } from './categories.service';

describe('ProductsService', () => {
  let service: ProductsService;
  let prisma: jest.Mocked<PrismaService>;
  let events: jest.Mocked<EventEmitter2>;
  let attributeValidation: jest.Mocked<AttributeValidationService>;

  const mockProduct = {
    id: 'prod-1',
    slug: 'test-product',
    name: 'Test Product',
    description: 'A test product',
    shortDescription: 'Test',
    status: 'DRAFT' as const,
    metadata: null,
    metaTitle: null,
    metaDescription: null,
    ogImageUrl: null,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    variants: [],
    categories: [],
    collections: [],
    media: [],
    optionDefinitions: [],
    attributeValues: [],
  };

  beforeEach(() => {
    prisma = {
      product: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      productVariant: {
        updateMany: jest.fn(),
      },
      productCategory: {
        createMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      productCollection: {
        createMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      productAttributeValue: {
        createMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      attributeDefinition: {
        findMany: jest.fn(),
      },
      $transaction: jest.fn((fn) => fn(prisma)),
    } as unknown as jest.Mocked<PrismaService>;

    events = {
      emit: jest.fn(),
    } as unknown as jest.Mocked<EventEmitter2>;

    attributeValidation = {
      validate: jest.fn().mockReturnValue({ valid: true }),
    } as unknown as jest.Mocked<AttributeValidationService>;

    service = new ProductsService(prisma, events, attributeValidation);
  });

  describe('findAll', () => {
    it('should return cursor-paginated products', async () => {
      (prisma.product.findMany as jest.Mock).mockResolvedValue([mockProduct]);
      (prisma.product.count as jest.Mock).mockResolvedValue(1);

      const result = await service.findAll(undefined, undefined, 20);
      expect(result.edges).toHaveLength(1);
      expect(result.totalCount).toBe(1);
    });

    it('should detect hasNextPage when more items exist', async () => {
      const items = Array.from({ length: 3 }, (_, i) => ({
        ...mockProduct,
        id: `prod-${i}`,
      }));
      (prisma.product.findMany as jest.Mock).mockResolvedValue(items);
      (prisma.product.count as jest.Mock).mockResolvedValue(5);

      const result = await service.findAll(undefined, undefined, 2);
      expect(result.edges).toHaveLength(2);
      expect(result.hasNextPage).toBe(true);
    });

    it('should apply category filter', async () => {
      (prisma.product.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.product.count as jest.Mock).mockResolvedValue(0);

      await service.findAll({ categorySlug: 'electronics' });
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            categories: {
              some: { category: { slug: 'electronics', deletedAt: null } },
            },
          }),
        }),
      );
    });

    it('should apply search filter', async () => {
      (prisma.product.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.product.count as jest.Mock).mockResolvedValue(0);

      await service.findAll({ search: 'laptop' });
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              expect.objectContaining({ name: { contains: 'laptop', mode: 'insensitive' } }),
            ]),
          }),
        }),
      );
    });

    it('should apply price range filter', async () => {
      (prisma.product.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.product.count as jest.Mock).mockResolvedValue(0);

      await service.findAll({ minPrice: 1000, maxPrice: 5000, currency: 'USD' });
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            variants: {
              some: {
                deletedAt: null,
                prices: {
                  some: {
                    currencyCode: 'USD',
                    amount: { gte: 1000, lte: 5000 },
                  },
                },
              },
            },
          }),
        }),
      );
    });

    it('should apply NAME sort', async () => {
      (prisma.product.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.product.count as jest.Mock).mockResolvedValue(0);

      await service.findAll(undefined, { field: 'NAME', direction: 'ASC' });
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
        }),
      );
    });

    it('should clamp first to minimum 1', async () => {
      (prisma.product.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.product.count as jest.Mock).mockResolvedValue(0);

      await service.findAll(undefined, undefined, 0);
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 2 }), // 1 + 1 for hasNextPage
      );
    });

    it('should apply attribute filter', async () => {
      (prisma.product.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.product.count as jest.Mock).mockResolvedValue(0);

      await service.findAll({ attributes: [{ slug: 'color', values: ['red', 'blue'] }] });
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([
              expect.objectContaining({
                attributeValues: expect.objectContaining({
                  some: expect.objectContaining({
                    attributeDefinition: { slug: 'color' },
                  }),
                }),
              }),
            ]),
          }),
        }),
      );
    });

    it('should apply CREATED_AT sort', async () => {
      (prisma.product.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.product.count as jest.Mock).mockResolvedValue(0);

      await service.findAll(undefined, { field: 'CREATED_AT', direction: 'DESC' });
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        }),
      );
    });

    it('should fall back to createdAt for PRICE sort', async () => {
      (prisma.product.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.product.count as jest.Mock).mockResolvedValue(0);

      await service.findAll(undefined, { field: 'PRICE', direction: 'ASC' });
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        }),
      );
    });

    it('should fall back to createdAt for POSITION sort', async () => {
      (prisma.product.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.product.count as jest.Mock).mockResolvedValue(0);

      await service.findAll(undefined, { field: 'POSITION', direction: 'DESC' });
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        }),
      );
    });

    it('should apply cursor filter when after is provided', async () => {
      (prisma.product.findMany as jest.Mock).mockResolvedValue([mockProduct]);
      (prisma.product.count as jest.Mock).mockResolvedValue(1);

      const validCursor = Buffer.from('id:some-id').toString('base64');
      const result = await service.findAll(undefined, undefined, 20, validCursor);
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: { gt: expect.any(String) },
          }),
        }),
      );
      expect(result.hasPreviousPage).toBe(true);
    });

    it('should return null cursors when no results', async () => {
      (prisma.product.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.product.count as jest.Mock).mockResolvedValue(0);

      const result = await service.findAll();
      expect(result.startCursor).toBeNull();
      expect(result.endCursor).toBeNull();
    });

    it('should apply collection filter', async () => {
      (prisma.product.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.product.count as jest.Mock).mockResolvedValue(0);

      await service.findAll({ collectionSlug: 'summer' });
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            collections: {
              some: { collection: { slug: 'summer', deletedAt: null } },
            },
          }),
        }),
      );
    });

    it('should apply status filter', async () => {
      (prisma.product.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.product.count as jest.Mock).mockResolvedValue(0);

      await service.findAll({ status: 'DRAFT' });
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'DRAFT',
          }),
        }),
      );
    });

    it('should apply minPrice only filter', async () => {
      (prisma.product.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.product.count as jest.Mock).mockResolvedValue(0);

      await service.findAll({ minPrice: 1000 });
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            variants: {
              some: {
                deletedAt: null,
                prices: {
                  some: {
                    amount: { gte: 1000 },
                  },
                },
              },
            },
          }),
        }),
      );
    });
  });

  describe('findBySlug', () => {
    it('should find active product by slug', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(mockProduct);

      const result = await service.findBySlug('test-product');
      expect(result).toEqual(mockProduct);
      expect(prisma.product.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ slug: 'test-product', status: 'ACTIVE' }),
        }),
      );
    });
  });

  describe('findById', () => {
    it('should find product by id', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(mockProduct);
      const result = await service.findById('prod-1');
      expect(result).toEqual(mockProduct);
      expect(prisma.product.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: 'prod-1', deletedAt: null }),
        }),
      );
    });

    it('should return null for non-existent product', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(null);
      const result = await service.findById('missing');
      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('should create product with auto-generated slug', async () => {
      (prisma.product.create as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.product.findUniqueOrThrow as jest.Mock).mockResolvedValue(mockProduct);

      const result = await service.create({ name: 'Test Product' });
      expect(result).toEqual(mockProduct);
    });

    it('should connect categories if provided', async () => {
      (prisma.product.create as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.product.findUniqueOrThrow as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.productCategory.createMany as jest.Mock).mockResolvedValue({ count: 1 });

      await service.create({ name: 'Test', categoryIds: ['cat-1'] });
      expect(prisma.productCategory.createMany).toHaveBeenCalled();
    });

    it('should connect collections if provided', async () => {
      (prisma.product.create as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.product.findUniqueOrThrow as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.productCollection.createMany as jest.Mock).mockResolvedValue({ count: 1 });

      await service.create({ name: 'Test', collectionIds: ['col-1'] });
      expect(prisma.productCollection.createMany).toHaveBeenCalled();
    });

    it('should validate attributes if provided', async () => {
      const mockDef = { id: 'def-1', name: 'Color', type: 'SELECT', options: [] };
      (prisma.attributeDefinition as any) = { findMany: jest.fn().mockResolvedValue([mockDef]) };
      (attributeValidation.validate as jest.Mock).mockReturnValue({
        valid: false,
        error: 'Invalid',
      });

      await expect(
        service.create({
          name: 'Test',
          attributes: [{ definitionId: 'def-1', value: 'bad' }],
        }),
      ).rejects.toThrow('Invalid value for attribute');
    });

    it('should create product with attributes when valid', async () => {
      const mockDef = { id: 'def-1', name: 'Color', type: 'SELECT', options: [] };
      (prisma.attributeDefinition.findMany as jest.Mock).mockResolvedValue([mockDef]);
      (attributeValidation.validate as jest.Mock).mockReturnValue({ valid: true });
      (prisma.product.create as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.productAttributeValue.createMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.product.findUniqueOrThrow as jest.Mock).mockResolvedValue(mockProduct);

      await service.create({ name: 'Test', attributes: [{ definitionId: 'def-1', value: 'red' }] });
      expect(prisma.productAttributeValue.createMany).toHaveBeenCalled();
    });

    it('should throw when attribute definition not found', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockResolvedValue([]);

      await expect(
        service.create({
          name: 'Test',
          attributes: [{ definitionId: 'missing-def', value: 'red' }],
        }),
      ).rejects.toThrow('Attribute definition missing-def not found');
    });
  });

  describe('update', () => {
    it('should update product fields', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.product.update as jest.Mock).mockResolvedValue({ ...mockProduct, name: 'Updated' });
      (prisma.product.findUniqueOrThrow as jest.Mock).mockResolvedValue({
        ...mockProduct,
        name: 'Updated',
      });

      const result = await service.update('prod-1', { name: 'Updated' });
      expect(result?.name).toBe('Updated');
    });

    it('should return null for non-existent product', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(null);
      const result = await service.update('missing', { name: 'Updated' });
      expect(result).toBeNull();
    });

    it('should replace category connections when provided', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.product.update as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.productCategory.deleteMany as jest.Mock).mockResolvedValue({ count: 0 });
      (prisma.productCategory.createMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.product.findUniqueOrThrow as jest.Mock).mockResolvedValue(mockProduct);

      await service.update('prod-1', { categoryIds: ['cat-1'] });
      expect(prisma.productCategory.deleteMany).toHaveBeenCalledWith({
        where: { productId: 'prod-1' },
      });
      expect(prisma.productCategory.createMany).toHaveBeenCalled();
    });

    it('should replace collection connections when provided', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.product.update as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.productCollection.deleteMany as jest.Mock).mockResolvedValue({ count: 0 });
      (prisma.productCollection.createMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.product.findUniqueOrThrow as jest.Mock).mockResolvedValue(mockProduct);

      await service.update('prod-1', { collectionIds: ['col-1'] });
      expect(prisma.productCollection.deleteMany).toHaveBeenCalledWith({
        where: { productId: 'prod-1' },
      });
      expect(prisma.productCollection.createMany).toHaveBeenCalled();
    });

    it('should validate attributes when provided on update', async () => {
      const mockDef = { id: 'def-1', name: 'Color', type: 'SELECT', options: [] };
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.attributeDefinition.findMany as jest.Mock).mockResolvedValue([mockDef]);
      (attributeValidation.validate as jest.Mock).mockReturnValue({
        valid: false,
        error: 'Invalid value',
      });

      await expect(
        service.update('prod-1', { attributes: [{ definitionId: 'def-1', value: 'bad' }] }),
      ).rejects.toThrow('Invalid value for attribute');
    });

    it('should replace attribute values when provided on update', async () => {
      const mockDef = { id: 'def-1', name: 'Color', type: 'SELECT', options: [] };
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.attributeDefinition.findMany as jest.Mock).mockResolvedValue([mockDef]);
      (attributeValidation.validate as jest.Mock).mockReturnValue({ valid: true });
      (prisma.product.update as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.productAttributeValue.deleteMany as jest.Mock).mockResolvedValue({ count: 0 });
      (prisma.productAttributeValue.createMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.product.findUniqueOrThrow as jest.Mock).mockResolvedValue(mockProduct);

      await service.update('prod-1', { attributes: [{ definitionId: 'def-1', value: 'blue' }] });
      expect(prisma.productAttributeValue.deleteMany).toHaveBeenCalledWith({
        where: { productId: 'prod-1' },
      });
      expect(prisma.productAttributeValue.createMany).toHaveBeenCalled();
    });

    it('should clear attributes when empty array provided', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.product.update as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.productAttributeValue.deleteMany as jest.Mock).mockResolvedValue({ count: 0 });
      (prisma.product.findUniqueOrThrow as jest.Mock).mockResolvedValue(mockProduct);

      await service.update('prod-1', { attributes: [] });
      expect(prisma.productAttributeValue.deleteMany).toHaveBeenCalled();
      expect(prisma.productAttributeValue.createMany).not.toHaveBeenCalled();
    });
  });

  describe('publish', () => {
    it('should publish a DRAFT product', async () => {
      const draftProduct = { ...mockProduct, status: 'DRAFT' };
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(draftProduct);
      (prisma.product.update as jest.Mock).mockResolvedValue({ ...draftProduct, status: 'ACTIVE' });

      const result = await service.publish('prod-1');
      expect(result?.status).toBe('ACTIVE');
      expect(events.emit).toHaveBeenCalledWith('product.published', { productId: 'prod-1' });
    });

    it('should throw when publishing non-DRAFT product', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue({
        ...mockProduct,
        status: 'ACTIVE',
      });

      await expect(service.publish('prod-1')).rejects.toThrow(CatalogError);
    });

    it('should return null for non-existent product', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.publish('missing');
      expect(result).toBeNull();
    });
  });

  describe('archive', () => {
    it('should archive an ACTIVE product', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue({
        ...mockProduct,
        status: 'ACTIVE',
      });
      (prisma.product.update as jest.Mock).mockResolvedValue({
        ...mockProduct,
        status: 'ARCHIVED',
      });

      const result = await service.archive('prod-1');
      expect(result?.status).toBe('ARCHIVED');
      expect(events.emit).toHaveBeenCalledWith('product.archived', { productId: 'prod-1' });
    });

    it('should throw when archiving non-ACTIVE product', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue({
        ...mockProduct,
        status: 'DRAFT',
      });

      await expect(service.archive('prod-1')).rejects.toThrow(CatalogError);
    });
  });

  describe('delete', () => {
    it('should soft delete product and cascade to variants', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.$transaction as jest.Mock).mockResolvedValue([]);

      const result = await service.delete('prod-1');
      expect(result).toBe(true);
      expect(events.emit).toHaveBeenCalledWith('product.deleted', { productId: 'prod-1' });
    });

    it('should return false for non-existent product', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.delete('missing');
      expect(result).toBe(false);
    });
  });
});
