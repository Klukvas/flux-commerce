import { SearchIndexingService } from './search-indexing.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { SearchService } from '../../../common/search/search.service';

describe('SearchIndexingService', () => {
  let service: SearchIndexingService;
  let prisma: jest.Mocked<PrismaService>;
  let search: jest.Mocked<SearchService>;

  const mockIndex = {
    updateSettings: jest.fn(),
    addDocuments: jest.fn(),
    deleteDocument: jest.fn(),
  };

  const mockProduct = {
    id: 'prod-1',
    name: 'Test Product',
    slug: 'test-product',
    description: 'A great product',
    status: 'ACTIVE',
    createdAt: new Date('2026-01-15T00:00:00Z'),
    categories: [
      {
        categoryId: 'cat-1',
        category: { name: 'Electronics' },
      },
    ],
    variants: [
      {
        sku: 'SKU-001',
        prices: [{ amount: 2999 }, { amount: 3999 }],
        attributeValues: [
          {
            attributeDefinition: { slug: 'color', type: 'SELECT' as const },
            value: 'Red',
          },
          {
            attributeDefinition: { slug: 'weight', type: 'NUMBER' as const },
            value: 150,
          },
        ],
      },
      {
        sku: 'SKU-002',
        prices: [{ amount: 1999 }],
        attributeValues: [],
      },
    ],
    attributeValues: [
      {
        attributeDefinition: { slug: 'brand', type: 'TEXT' as const },
        value: 'TestBrand',
      },
      {
        attributeDefinition: { slug: 'is-featured', type: 'BOOLEAN' as const },
        value: true,
      },
    ],
    media: [{ url: 'https://cdn.example.com/img1.jpg' }],
  };

  beforeEach(() => {
    mockIndex.updateSettings.mockReset();
    mockIndex.addDocuments.mockReset();
    mockIndex.deleteDocument.mockReset();

    prisma = {
      product: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
      },
      searchDocument: {
        upsert: jest.fn(),
        deleteMany: jest.fn(),
      },
      attributeDefinition: {
        findMany: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    search = {
      client: {
        index: jest.fn().mockReturnValue(mockIndex),
      },
    } as unknown as jest.Mocked<SearchService>;

    service = new SearchIndexingService(prisma, search);
  });

  describe('buildDocument', () => {
    it('should build document with correct base fields', () => {
      const result = (service as any).buildDocument(mockProduct);

      expect(result.id).toBe('prod-1');
      expect(result.title).toBe('Test Product');
      expect(result.slug).toBe('test-product');
      expect(result.description).toBe('A great product');
      expect(result.status).toBe('ACTIVE');
      expect(result.createdAt).toBe(new Date('2026-01-15T00:00:00Z').getTime());
    });

    it('should extract lowest price from all variants', () => {
      const result = (service as any).buildDocument(mockProduct);
      expect(result.price).toBe(1999);
    });

    it('should collect all SKUs from variants', () => {
      const result = (service as any).buildDocument(mockProduct);
      expect(result.sku).toEqual(['SKU-001', 'SKU-002']);
    });

    it('should extract category IDs and names', () => {
      const result = (service as any).buildDocument(mockProduct);
      expect(result.categoryIds).toEqual(['cat-1']);
      expect(result.categoryNames).toEqual(['Electronics']);
    });

    it('should use first media url as image', () => {
      const result = (service as any).buildDocument(mockProduct);
      expect(result.imageUrl).toBe('https://cdn.example.com/img1.jpg');
    });

    it('should set imageUrl to null when no media exists', () => {
      const productWithoutMedia = { ...mockProduct, media: [] };
      const result = (service as any).buildDocument(productWithoutMedia);
      expect(result.imageUrl).toBeNull();
    });

    it('should set price to null when no variants have prices', () => {
      const productWithoutPrices = {
        ...mockProduct,
        variants: [{ sku: 'SKU-X', prices: [], attributeValues: [] }],
      };
      const result = (service as any).buildDocument(productWithoutPrices);
      expect(result.price).toBeNull();
    });

    it('should flatten SELECT attribute as attr_<slug> string', () => {
      const result = (service as any).buildDocument(mockProduct);
      expect(result['attr_color']).toBe('Red');
    });

    it('should flatten NUMBER attribute as attr_<slug>_num number', () => {
      const result = (service as any).buildDocument(mockProduct);
      expect(result['attr_weight_num']).toBe(150);
    });

    it('should flatten BOOLEAN attribute as attr_<slug>_bool boolean', () => {
      const result = (service as any).buildDocument(mockProduct);
      expect(result['attr_is-featured_bool']).toBe(true);
    });

    it('should flatten TEXT attribute as attr_<slug> string', () => {
      const result = (service as any).buildDocument(mockProduct);
      expect(result['attr_brand']).toBe('TestBrand');
    });

    it('should merge product-level and variant-level attributes', () => {
      const result = (service as any).buildDocument(mockProduct);
      // Product-level attributes
      expect(result['attr_brand']).toBeDefined();
      expect(result['attr_is-featured_bool']).toBeDefined();
      // Variant-level attributes
      expect(result['attr_color']).toBeDefined();
      expect(result['attr_weight_num']).toBeDefined();
    });
  });

  describe('indexProduct', () => {
    it('should fetch product, build document, and index in Meilisearch', async () => {
      (prisma.product.findUnique as jest.Mock).mockResolvedValue(mockProduct);
      (mockIndex.addDocuments as jest.Mock).mockResolvedValue({ taskUid: 1 });
      (prisma.searchDocument.upsert as jest.Mock).mockResolvedValue({});

      await service.indexProduct('prod-1');

      expect(prisma.product.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'prod-1' } }),
      );
      expect(search.client.index).toHaveBeenCalledWith('products');
      expect(mockIndex.addDocuments).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'prod-1',
            title: 'Test Product',
          }),
        ]),
      );
    });

    it('should upsert search document in database', async () => {
      (prisma.product.findUnique as jest.Mock).mockResolvedValue(mockProduct);
      (mockIndex.addDocuments as jest.Mock).mockResolvedValue({ taskUid: 1 });
      (prisma.searchDocument.upsert as jest.Mock).mockResolvedValue({});

      await service.indexProduct('prod-1');

      expect(prisma.searchDocument.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            entityType_entityId_locale: {
              entityType: 'product',
              entityId: 'prod-1',
              locale: 'en',
            },
          },
          create: expect.objectContaining({
            entityType: 'product',
            entityId: 'prod-1',
            title: 'Test Product',
            locale: 'en',
          }),
        }),
      );
    });

    it('should skip indexing when product not found', async () => {
      (prisma.product.findUnique as jest.Mock).mockResolvedValue(null);

      await service.indexProduct('prod-missing');

      expect(mockIndex.addDocuments).not.toHaveBeenCalled();
      expect(prisma.searchDocument.upsert).not.toHaveBeenCalled();
    });
  });

  describe('deleteProduct', () => {
    it('should delete from Meilisearch and database', async () => {
      (mockIndex.deleteDocument as jest.Mock).mockResolvedValue({ taskUid: 2 });
      (prisma.searchDocument.deleteMany as jest.Mock).mockResolvedValue({ count: 1 });

      await service.deleteProduct('prod-1');

      expect(search.client.index).toHaveBeenCalledWith('products');
      expect(mockIndex.deleteDocument).toHaveBeenCalledWith('prod-1');
      expect(prisma.searchDocument.deleteMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { entityType: 'product', entityId: 'prod-1' },
        }),
      );
    });

    it('should still delete from database when Meilisearch fails', async () => {
      (mockIndex.deleteDocument as jest.Mock).mockRejectedValue(new Error('Connection failed'));
      (prisma.searchDocument.deleteMany as jest.Mock).mockResolvedValue({ count: 1 });

      await service.deleteProduct('prod-1');

      expect(prisma.searchDocument.deleteMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { entityType: 'product', entityId: 'prod-1' },
        }),
      );
    });
  });

  describe('reindexAll', () => {
    it('should fetch all active products and index them', async () => {
      const products = [mockProduct, { ...mockProduct, id: 'prod-2', name: 'Product 2' }];
      (prisma.product.findMany as jest.Mock).mockResolvedValue(products);
      (mockIndex.addDocuments as jest.Mock).mockResolvedValue({ taskUid: 3 });
      (prisma.searchDocument.upsert as jest.Mock).mockResolvedValue({});

      const count = await service.reindexAll();

      expect(count).toBe(2);
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: 'ACTIVE', deletedAt: null },
        }),
      );
      expect(mockIndex.addDocuments).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ id: 'prod-1' }),
          expect.objectContaining({ id: 'prod-2' }),
        ]),
      );
    });

    it('should upsert search documents for all products', async () => {
      const products = [mockProduct];
      (prisma.product.findMany as jest.Mock).mockResolvedValue(products);
      (mockIndex.addDocuments as jest.Mock).mockResolvedValue({ taskUid: 3 });
      (prisma.searchDocument.upsert as jest.Mock).mockResolvedValue({});

      await service.reindexAll();

      expect(prisma.searchDocument.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            entityType_entityId_locale: {
              entityType: 'product',
              entityId: 'prod-1',
              locale: 'en',
            },
          },
        }),
      );
    });

    it('should return 0 and skip addDocuments when no products found', async () => {
      (prisma.product.findMany as jest.Mock).mockResolvedValue([]);

      const count = await service.reindexAll();

      expect(count).toBe(0);
      expect(mockIndex.addDocuments).not.toHaveBeenCalled();
    });
  });

  describe('configureIndex', () => {
    it('should configure search index settings', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockResolvedValue([
        { slug: 'color', type: 'SELECT', isFilterable: true },
        { slug: 'weight', type: 'NUMBER', isFilterable: true },
        { slug: 'in-stock', type: 'BOOLEAN', isFilterable: true },
      ]);
      (mockIndex.updateSettings as jest.Mock).mockResolvedValue({ taskUid: 4 });

      await service.configureIndex();

      expect(mockIndex.updateSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          searchableAttributes: ['title', 'description', 'sku', 'categoryNames'],
          filterableAttributes: expect.arrayContaining([
            'status',
            'categoryIds',
            'price',
            'attr_color',
            'attr_weight_num',
            'attr_in-stock_bool',
          ]),
          sortableAttributes: ['price', 'createdAt', 'title'],
        }),
      );
    });

    it('should use base attributes when fetching definitions fails', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockRejectedValue(new Error('DB error'));
      (mockIndex.updateSettings as jest.Mock).mockResolvedValue({ taskUid: 5 });

      await service.configureIndex();

      expect(mockIndex.updateSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          filterableAttributes: ['status', 'categoryIds', 'price'],
        }),
      );
    });

    it('should not throw when index configuration fails', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockResolvedValue([]);
      (mockIndex.updateSettings as jest.Mock).mockRejectedValue(
        new Error('Meilisearch unavailable'),
      );

      await expect(service.configureIndex()).resolves.not.toThrow();
    });
  });
});
