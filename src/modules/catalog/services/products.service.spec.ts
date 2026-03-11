import { ForbiddenException } from '@nestjs/common';
import { ProductsService } from './products.service';
import { ProductCacheService } from './product-cache.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { AttributeValidationService } from '../../attributes/services/attribute-validation.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CatalogError } from './categories.service';

describe('ProductsService', () => {
  let service: ProductsService;
  let prisma: jest.Mocked<PrismaService>;
  let events: jest.Mocked<EventEmitter2>;
  let attributeValidation: jest.Mocked<AttributeValidationService>;
  let productCache: jest.Mocked<ProductCacheService>;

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
      productSalesChannel: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      category: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      $transaction: jest.fn((fn) => fn(prisma)),
    } as unknown as jest.Mocked<PrismaService>;

    events = {
      emit: jest.fn(),
    } as unknown as jest.Mocked<EventEmitter2>;

    attributeValidation = {
      validate: jest.fn().mockReturnValue({ valid: true }),
    } as unknown as jest.Mocked<AttributeValidationService>;

    productCache = {
      getById: jest.fn().mockResolvedValue(null),
      getBySlug: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
      invalidate: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<ProductCacheService>;

    service = new ProductsService(prisma, events, attributeValidation, productCache);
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

    it('should apply category filter including children', async () => {
      (prisma.product.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.product.count as jest.Mock).mockResolvedValue(0);
      // collectCategorySlugs now loads all categories in one query and traverses in memory
      (prisma.category as unknown as { findMany: jest.Mock }).findMany.mockResolvedValue([
        { id: 'cat-1', slug: 'electronics', parentId: null },
        { id: 'cat-2', slug: 'laptops', parentId: 'cat-1' },
        { id: 'cat-3', slug: 'phones', parentId: 'cat-1' },
      ]);

      await service.findAll({ categorySlug: 'electronics' });
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            categories: {
              some: {
                category: { slug: { in: ['electronics', 'laptops', 'phones'] }, deletedAt: null },
              },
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

    it('should apply composite cursor filter for NAME sort', async () => {
      (prisma.product.findMany as jest.Mock).mockResolvedValue([mockProduct]);
      (prisma.product.count as jest.Mock).mockResolvedValue(1);

      const compositeCursor = Buffer.from(
        JSON.stringify({ id: 'prod-0', sortField: 'name', sortValue: 'Alpha' }),
      ).toString('base64');
      await service.findAll(undefined, { field: 'NAME', direction: 'ASC' }, 20, compositeCursor);
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [{ name: { gt: 'Alpha' } }, { name: 'Alpha', id: { gt: 'prod-0' } }],
          }),
        }),
      );
    });

    it('should use lt comparator for DESC sort cursor', async () => {
      (prisma.product.findMany as jest.Mock).mockResolvedValue([mockProduct]);
      (prisma.product.count as jest.Mock).mockResolvedValue(1);

      const compositeCursor = Buffer.from(
        JSON.stringify({ id: 'prod-0', sortField: 'createdAt', sortValue: '2026-01-01' }),
      ).toString('base64');
      await service.findAll(
        undefined,
        { field: 'CREATED_AT', direction: 'DESC' },
        20,
        compositeCursor,
      );
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              { createdAt: { lt: '2026-01-01' } },
              { createdAt: '2026-01-01', id: { gt: 'prod-0' } },
            ],
          }),
        }),
      );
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

    it('should include channel filter when channelId provided', async () => {
      (prisma.product.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.product.count as jest.Mock).mockResolvedValue(0);

      await service.findAll(undefined, undefined, 20, undefined, 'ch-1');
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            salesChannels: { some: { salesChannelId: 'ch-1' } },
          }),
        }),
      );
    });

    it('should omit channel filter when channelId is not provided', async () => {
      (prisma.product.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.product.count as jest.Mock).mockResolvedValue(0);

      await service.findAll(undefined, undefined, 20);
      const callArg = (prisma.product.findMany as jest.Mock).mock.calls[0][0];
      expect(callArg.where).not.toHaveProperty('salesChannels');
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

    it('should return cached product on cache hit', async () => {
      (productCache.getBySlug as jest.Mock).mockResolvedValue(mockProduct);

      const result = await service.findBySlug('test-product');
      expect(result).toEqual(mockProduct);
      expect(prisma.product.findFirst).not.toHaveBeenCalled();
    });

    it('should populate cache on cache miss', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(mockProduct);

      await service.findBySlug('test-product');
      expect(productCache.set).toHaveBeenCalledWith('prod-1', 'test-product', mockProduct);
    });

    it('should include channel filter when channelId provided', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(mockProduct);

      await service.findBySlug('test-product', 'ch-1');
      expect(prisma.product.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            salesChannels: { some: { salesChannelId: 'ch-1' } },
          }),
        }),
      );
    });

    it('should use channelId-prefixed key for cache lookup and storage when channelId provided', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(mockProduct);

      await service.findBySlug('test-product', 'ch-1');
      expect(productCache.getBySlug).toHaveBeenCalledWith('ch-1:test-product');
      expect(productCache.set).toHaveBeenCalledWith('prod-1', 'ch-1:test-product', mockProduct);
    });

    it('should return cached product using channelId-prefixed key on cache hit', async () => {
      (productCache.getBySlug as jest.Mock).mockResolvedValue(mockProduct);

      const result = await service.findBySlug('test-product', 'ch-1');
      expect(result).toEqual(mockProduct);
      expect(prisma.product.findFirst).not.toHaveBeenCalled();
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

    it('should return cached product on cache hit', async () => {
      (productCache.getById as jest.Mock).mockResolvedValue(mockProduct);

      const result = await service.findById('prod-1');
      expect(result).toEqual(mockProduct);
      expect(prisma.product.findFirst).not.toHaveBeenCalled();
    });

    it('should populate cache on cache miss', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(mockProduct);

      await service.findById('prod-1');
      expect(productCache.set).toHaveBeenCalledWith('prod-1', 'test-product', mockProduct);
    });

    it('should include channel filter when channelId provided', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(mockProduct);

      await service.findById('prod-1', 'ch-1');
      expect(prisma.product.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            salesChannels: { some: { salesChannelId: 'ch-1' } },
          }),
        }),
      );
    });

    it('should use channelId-prefixed key for cache lookup and storage when channelId provided', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(mockProduct);

      await service.findById('prod-1', 'ch-1');
      expect(productCache.getById).toHaveBeenCalledWith('ch-1:prod-1');
      expect(productCache.set).toHaveBeenCalledWith('ch-1:prod-1', 'test-product', mockProduct);
    });

    it('should return cached product using channelId-prefixed key on cache hit', async () => {
      (productCache.getById as jest.Mock).mockResolvedValue(mockProduct);

      const result = await service.findById('prod-1', 'ch-1');
      expect(result).toEqual(mockProduct);
      expect(prisma.product.findFirst).not.toHaveBeenCalled();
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

    it('should auto-assign product to channel when channelId provided', async () => {
      (prisma.product.create as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.product.findUniqueOrThrow as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.productSalesChannel as any).create = jest.fn().mockResolvedValue({});

      await service.create({ name: 'Test Product' }, 'ch-1');

      expect((prisma as any).productSalesChannel.create).toHaveBeenCalledWith({
        data: { productId: 'prod-1', salesChannelId: 'ch-1' },
      });
    });

    it('should not assign product to channel when channelId is omitted', async () => {
      (prisma.product.create as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.product.findUniqueOrThrow as jest.Mock).mockResolvedValue(mockProduct);

      await service.create({ name: 'Test Product' });

      expect((prisma as any).productSalesChannel.create).not.toHaveBeenCalled();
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

    it('should invalidate cache after update', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.product.update as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.product.findUniqueOrThrow as jest.Mock).mockResolvedValue(mockProduct);

      await service.update('prod-1', { name: 'Updated' });
      expect(productCache.invalidate).toHaveBeenCalledWith('prod-1', 'test-product');
    });

    it('should throw ForbiddenException when channelId provided and product not in channel', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.productSalesChannel as any).findUnique = jest.fn().mockResolvedValue(null);

      await expect(service.update('prod-1', { name: 'Updated' }, 'ch-1')).rejects.toThrow(
        'Access denied: product does not belong to your channel',
      );
    });

    it('should proceed with update when channelId provided and product is in channel', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.productSalesChannel as any).findUnique = jest
        .fn()
        .mockResolvedValue({ productId: 'prod-1', salesChannelId: 'ch-1' });
      (prisma.product.update as jest.Mock).mockResolvedValue({ ...mockProduct, name: 'Updated' });
      (prisma.product.findUniqueOrThrow as jest.Mock).mockResolvedValue({
        ...mockProduct,
        name: 'Updated',
      });

      const result = await service.update('prod-1', { name: 'Updated' }, 'ch-1');
      expect(result?.name).toBe('Updated');
    });
  });

  describe('publish', () => {
    it('should publish a DRAFT product', async () => {
      const draftProduct = { ...mockProduct, status: 'DRAFT' };
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(draftProduct);
      (prisma.product.update as jest.Mock).mockResolvedValue({ ...draftProduct, status: 'ACTIVE' });

      const result = await service.publish('prod-1');
      expect(result?.status).toBe('ACTIVE');
      expect(events.emit).toHaveBeenCalledWith('product.published', {
        productId: 'prod-1',
        slug: 'test-product',
      });
    });

    it('should invalidate cache after publish', async () => {
      const draftProduct = { ...mockProduct, status: 'DRAFT' };
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(draftProduct);
      (prisma.product.update as jest.Mock).mockResolvedValue({ ...draftProduct, status: 'ACTIVE' });

      await service.publish('prod-1');
      expect(productCache.invalidate).toHaveBeenCalledWith('prod-1', 'test-product');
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

    it('should throw ForbiddenException when channelId provided and product not in channel', async () => {
      const draftProduct = { ...mockProduct, status: 'DRAFT' };
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(draftProduct);
      (prisma.productSalesChannel as any).findUnique = jest.fn().mockResolvedValue(null);

      await expect(service.publish('prod-1', 'ch-1')).rejects.toThrow(
        'Access denied: product does not belong to your channel',
      );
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
      expect(events.emit).toHaveBeenCalledWith('product.archived', {
        productId: 'prod-1',
        slug: 'test-product',
      });
    });

    it('should invalidate cache after archive', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue({
        ...mockProduct,
        status: 'ACTIVE',
      });
      (prisma.product.update as jest.Mock).mockResolvedValue({
        ...mockProduct,
        status: 'ARCHIVED',
      });

      await service.archive('prod-1');
      expect(productCache.invalidate).toHaveBeenCalledWith('prod-1', 'test-product');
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
      expect(events.emit).toHaveBeenCalledWith('product.deleted', {
        productId: 'prod-1',
        slug: 'test-product',
      });
    });

    it('should invalidate cache after delete', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.$transaction as jest.Mock).mockResolvedValue([]);

      await service.delete('prod-1');
      expect(productCache.invalidate).toHaveBeenCalledWith('prod-1', 'test-product');
    });

    it('should return false for non-existent product', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.delete('missing');
      expect(result).toBe(false);
    });

    it('should throw ForbiddenException when channelId provided and product not in channel', async () => {
      (prisma.product.findFirst as jest.Mock).mockResolvedValue(mockProduct);
      (prisma.productSalesChannel as any).findUnique = jest.fn().mockResolvedValue(null);

      await expect(service.delete('prod-1', 'ch-1')).rejects.toThrow(
        'Access denied: product does not belong to your channel',
      );
    });
  });
});
