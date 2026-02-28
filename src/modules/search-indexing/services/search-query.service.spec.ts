import { SearchQueryService } from './search-query.service';
import { SearchService } from '../../../common/search/search.service';
import { PrismaService } from '../../../common/database/prisma.service';

describe('SearchQueryService', () => {
  let service: SearchQueryService;
  let search: jest.Mocked<SearchService>;
  let prisma: jest.Mocked<PrismaService>;

  const mockIndex = {
    search: jest.fn(),
  };

  beforeEach(() => {
    mockIndex.search.mockReset();

    search = {
      client: {
        index: jest.fn().mockReturnValue(mockIndex),
      },
    } as unknown as jest.Mocked<SearchService>;

    prisma = {
      product: {
        findMany: jest.fn(),
        count: jest.fn(),
      },
      attributeDefinition: {
        findMany: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    service = new SearchQueryService(search, prisma);
  });

  describe('searchProducts', () => {
    it('should search Meilisearch and return mapped results', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockResolvedValue([]);
      mockIndex.search.mockResolvedValue({
        hits: [
          {
            id: 'prod-1',
            title: 'Widget',
            slug: 'widget',
            description: 'A widget',
            price: 999,
            imageUrl: 'http://img.com/widget.jpg',
            _rankingScore: 0.95,
          },
        ],
        estimatedTotalHits: 1,
        processingTimeMs: 5,
        facetDistribution: { categoryIds: { 'cat-1': 10 } },
      });

      const result = await service.searchProducts({ query: 'widget' });

      expect(result.hits).toHaveLength(1);
      expect(result.hits[0].id).toBe('prod-1');
      expect(result.hits[0].title).toBe('Widget');
      expect(result.hits[0].score).toBe(0.95);
      expect(result.totalHits).toBe(1);
      expect(result.processingTimeMs).toBe(5);
      expect(result.query).toBe('widget');
    });

    it('should apply pagination with default page 1 and limit 20', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockResolvedValue([]);
      mockIndex.search.mockResolvedValue({
        hits: [],
        estimatedTotalHits: 0,
        processingTimeMs: 1,
      });

      await service.searchProducts({ query: 'test' });

      expect(mockIndex.search).toHaveBeenCalledWith(
        'test',
        expect.objectContaining({ limit: 20, offset: 0 }),
      );
    });

    it('should calculate offset from page and limit', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockResolvedValue([]);
      mockIndex.search.mockResolvedValue({
        hits: [],
        estimatedTotalHits: 0,
        processingTimeMs: 1,
      });

      await service.searchProducts({ query: 'test', page: 3, limit: 10 });

      expect(mockIndex.search).toHaveBeenCalledWith(
        'test',
        expect.objectContaining({ limit: 10, offset: 20 }),
      );
    });

    it('should build filters from input', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockResolvedValue([]);
      mockIndex.search.mockResolvedValue({
        hits: [],
        estimatedTotalHits: 0,
        processingTimeMs: 1,
      });

      await service.searchProducts({
        query: 'test',
        filters: [{ field: 'categoryIds', values: ['cat-1', 'cat-2'] }],
      });

      expect(mockIndex.search).toHaveBeenCalledWith(
        'test',
        expect.objectContaining({
          filter: ['categoryIds IN ["cat-1", "cat-2"]'],
        }),
      );
    });

    it('should build single-value filter correctly', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockResolvedValue([]);
      mockIndex.search.mockResolvedValue({
        hits: [],
        estimatedTotalHits: 0,
        processingTimeMs: 1,
      });

      await service.searchProducts({
        query: 'test',
        filters: [{ field: 'status', values: ['ACTIVE'] }],
      });

      expect(mockIndex.search).toHaveBeenCalledWith(
        'test',
        expect.objectContaining({
          filter: ['status = "ACTIVE"'],
        }),
      );
    });

    it('should pass sort parameter when provided', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockResolvedValue([]);
      mockIndex.search.mockResolvedValue({
        hits: [],
        estimatedTotalHits: 0,
        processingTimeMs: 1,
      });

      await service.searchProducts({ query: 'test', sort: 'price:asc' });

      expect(mockIndex.search).toHaveBeenCalledWith(
        'test',
        expect.objectContaining({ sort: ['price:asc'] }),
      );
    });

    it('should handle null description, imageUrl, score, and price', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockResolvedValue([]);
      mockIndex.search.mockResolvedValue({
        hits: [{ id: 'p1', title: 'T', slug: 's' }],
        estimatedTotalHits: 1,
        processingTimeMs: 1,
      });

      const result = await service.searchProducts({ query: 'test' });

      expect(result.hits[0].description).toBeNull();
      expect(result.hits[0].price).toBeNull();
      expect(result.hits[0].imageUrl).toBeNull();
      expect(result.hits[0].score).toBeNull();
    });

    it('should fallback to hits.length when estimatedTotalHits is missing', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockResolvedValue([]);
      mockIndex.search.mockResolvedValue({
        hits: [{ id: 'p1', title: 'T', slug: 's' }],
        processingTimeMs: 1,
      });

      const result = await service.searchProducts({ query: 'test' });

      expect(result.totalHits).toBe(1);
    });

    it('should include dynamic facet attributes from attribute definitions', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockResolvedValue([
        { slug: 'color', type: 'SELECT', isFilterable: true },
        { slug: 'weight', type: 'NUMBER', isFilterable: true },
        { slug: 'active', type: 'BOOLEAN', isFilterable: true },
      ]);
      mockIndex.search.mockResolvedValue({
        hits: [],
        estimatedTotalHits: 0,
        processingTimeMs: 1,
      });

      await service.searchProducts({ query: 'test' });

      expect(mockIndex.search).toHaveBeenCalledWith(
        'test',
        expect.objectContaining({
          facets: expect.arrayContaining([
            'categoryIds',
            'attr_color',
            'attr_weight_num',
            'attr_active_bool',
          ]),
        }),
      );
    });

    it('should use base facets when attribute lookup fails', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockRejectedValue(
        new Error('DB error'),
      );
      mockIndex.search.mockResolvedValue({
        hits: [],
        estimatedTotalHits: 0,
        processingTimeMs: 1,
      });

      await service.searchProducts({ query: 'test' });

      expect(mockIndex.search).toHaveBeenCalledWith(
        'test',
        expect.objectContaining({ facets: ['categoryIds'] }),
      );
    });

    it('should handle null facetDistribution', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockResolvedValue([]);
      mockIndex.search.mockResolvedValue({
        hits: [],
        estimatedTotalHits: 0,
        processingTimeMs: 1,
      });

      const result = await service.searchProducts({ query: 'test' });

      expect(result.facetDistribution).toBeNull();
    });
  });

  describe('searchWithFallback', () => {
    it('should return Meilisearch results when available', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockResolvedValue([]);
      mockIndex.search.mockResolvedValue({
        hits: [{ id: 'p1', title: 'Product', slug: 'product' }],
        estimatedTotalHits: 1,
        processingTimeMs: 2,
      });

      const result = await service.searchWithFallback({ query: 'product' });

      expect(result.hits).toHaveLength(1);
      expect(result.hits[0].id).toBe('p1');
    });

    it('should fallback to database search when Meilisearch fails', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockRejectedValue(
        new Error('unavailable'),
      );
      mockIndex.search.mockRejectedValue(new Error('Connection refused'));

      const mockProducts = [
        {
          id: 'db-1',
          name: 'DB Product',
          slug: 'db-product',
          description: 'From DB',
          variants: [
            { prices: [{ amount: 1500 }, { amount: 2000 }] },
          ],
          media: [{ url: 'http://img.com/db.jpg' }],
        },
      ];
      (prisma.product.findMany as jest.Mock).mockResolvedValue(mockProducts);
      (prisma.product.count as jest.Mock).mockResolvedValue(1);

      const result = await service.searchWithFallback({ query: 'product' });

      expect(result.hits).toHaveLength(1);
      expect(result.hits[0].id).toBe('db-1');
      expect(result.hits[0].title).toBe('DB Product');
      expect(result.hits[0].price).toBe(1500);
      expect(result.hits[0].imageUrl).toBe('http://img.com/db.jpg');
      expect(result.hits[0].score).toBeNull();
      expect(result.facetDistribution).toBeNull();
    });

    it('should handle products with no variants/prices in database fallback', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockRejectedValue(
        new Error('unavailable'),
      );
      mockIndex.search.mockRejectedValue(new Error('Connection refused'));

      const mockProducts = [
        {
          id: 'db-2',
          name: 'No Price',
          slug: 'no-price',
          description: null,
          variants: [{ prices: [] }],
          media: [],
        },
      ];
      (prisma.product.findMany as jest.Mock).mockResolvedValue(mockProducts);
      (prisma.product.count as jest.Mock).mockResolvedValue(1);

      const result = await service.searchWithFallback({ query: 'no-price' });

      expect(result.hits[0].price).toBeNull();
      expect(result.hits[0].imageUrl).toBeNull();
      expect(result.hits[0].description).toBeNull();
    });
  });
});
