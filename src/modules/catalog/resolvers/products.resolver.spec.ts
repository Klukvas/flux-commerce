import { ProductsResolver } from './products.resolver';
import { ProductsService } from '../services/products.service';
import { CatalogError } from '../services/categories.service';

describe('ProductsResolver', () => {
  let resolver: ProductsResolver;
  let productsService: jest.Mocked<ProductsService>;

  const mockProduct = {
    id: 'prod-1',
    slug: 'test-product',
    name: 'Test Product',
    description: 'A test',
    status: 'ACTIVE',
    variants: [],
    categories: [],
    collections: [],
    media: [],
    optionDefinitions: [],
    attributeValues: [],
  };

  beforeEach(() => {
    productsService = {
      findAll: jest.fn(),
      findBySlug: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      publish: jest.fn(),
      archive: jest.fn(),
      delete: jest.fn(),
    } as unknown as jest.Mocked<ProductsService>;

    resolver = new ProductsResolver(productsService);
  });

  // ── products query ────────────────────────────────────────

  describe('products', () => {
    it('returns connection with edges, pageInfo and totalCount', async () => {
      productsService.findAll.mockResolvedValue({
        edges: [{ node: mockProduct as never, cursor: 'cursor-1' }],
        totalCount: 1,
        hasNextPage: false,
        hasPreviousPage: false,
        startCursor: 'cursor-1',
        endCursor: 'cursor-1',
      });

      const result = await resolver.products(10, undefined, undefined, undefined);

      expect(result.edges).toHaveLength(1);
      expect(result.edges[0].cursor).toBe('cursor-1');
      expect(result.pageInfo).toEqual({
        hasNextPage: false,
        hasPreviousPage: false,
        startCursor: 'cursor-1',
        endCursor: 'cursor-1',
      });
      expect(result.totalCount).toBe(1);
    });

    it('passes filter and sort to the service', async () => {
      productsService.findAll.mockResolvedValue({
        edges: [],
        totalCount: 0,
        hasNextPage: false,
        hasPreviousPage: false,
        startCursor: null,
        endCursor: null,
      });

      const filter = { categorySlug: 'shoes' } as never;
      const sort = { field: 'NAME', direction: 'ASC' } as never;

      await resolver.products(5, 'abc', filter, sort);

      expect(productsService.findAll).toHaveBeenCalledWith(filter, sort, 5, 'abc', undefined);
    });
  });

  // ── product query ─────────────────────────────────────────

  describe('product', () => {
    it('returns product by slug', async () => {
      productsService.findBySlug.mockResolvedValue(mockProduct as never);

      const result = await resolver.product('test-product', undefined);

      expect(productsService.findBySlug).toHaveBeenCalledWith('test-product', undefined);
      expect(result).toEqual(mockProduct);
    });

    it('returns product by id', async () => {
      productsService.findById.mockResolvedValue(mockProduct as never);

      const result = await resolver.product(undefined, 'prod-1');

      expect(productsService.findById).toHaveBeenCalledWith('prod-1', undefined);
      expect(result).toEqual(mockProduct);
    });

    it('throws if neither slug nor id provided', async () => {
      await expect(resolver.product(undefined, undefined)).rejects.toThrow(
        'Either slug or id must be provided',
      );
    });
  });

  // ── createProduct ─────────────────────────────────────────

  describe('createProduct', () => {
    it('returns success with product on valid input', async () => {
      productsService.create.mockResolvedValue(mockProduct as never);

      const result = await resolver.createProduct({ name: 'Test Product' } as never);

      expect(result).toEqual(
        expect.objectContaining({ product: expect.objectContaining({ id: 'prod-1' }) }),
      );
    });

    it('returns validation error for empty name', async () => {
      const result = await resolver.createProduct({ name: '' } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([expect.objectContaining({ field: 'name' })]),
        }),
      );
      expect(productsService.create).not.toHaveBeenCalled();
    });

    it('returns validation error on CatalogError from service', async () => {
      productsService.create.mockRejectedValue(new CatalogError('Duplicate slug'));

      const result = await resolver.createProduct({ name: 'Valid Name' } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Duplicate slug',
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'name', message: 'Duplicate slug' }],
        }),
      );
    });

    it('should rethrow non-CatalogError', async () => {
      productsService.create.mockRejectedValue(new Error('DB connection lost'));

      await expect(resolver.createProduct({ name: 'Valid Name' } as never)).rejects.toThrow(
        'DB connection lost',
      );
    });

    it('should map categories and collections from join tables', async () => {
      productsService.create.mockResolvedValue({
        ...mockProduct,
        categories: [{ category: { id: 'cat-1', name: 'Electronics' } }],
        collections: [{ collection: { id: 'col-1', name: 'New' } }],
        variants: [
          {
            id: 'v-1',
            optionValues: [{ optionValue: { id: 'ov-1', value: 'Red' } }],
            prices: [],
          },
        ],
      } as never);

      const result = await resolver.createProduct({ name: 'Test Product' } as never);

      expect(result).toEqual(
        expect.objectContaining({
          product: expect.objectContaining({
            categories: [{ id: 'cat-1', name: 'Electronics' }],
            collections: [{ id: 'col-1', name: 'New' }],
            variants: [
              expect.objectContaining({
                id: 'v-1',
                optionValues: [{ id: 'ov-1', value: 'Red' }],
              }),
            ],
          }),
        }),
      );
    });
  });

  // ── updateProduct ─────────────────────────────────────────

  describe('updateProduct', () => {
    it('returns success with updated product', async () => {
      const updated = { ...mockProduct, name: 'Updated Name' };
      productsService.update.mockResolvedValue(updated as never);

      const result = await resolver.updateProduct('prod-1', { name: 'Updated Name' } as never);

      expect(result).toEqual(
        expect.objectContaining({
          product: expect.objectContaining({ name: 'Updated Name' }),
        }),
      );
    });

    it('returns NOT_FOUND when service returns null', async () => {
      productsService.update.mockResolvedValue(null);

      const result = await resolver.updateProduct('missing-id', { name: 'X' } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Product not found',
          code: 'NOT_FOUND',
          entity: 'Product',
          entityId: 'missing-id',
        }),
      );
    });

    it('returns validation error on invalid slug with spaces', async () => {
      const result = await resolver.updateProduct('prod-1', {
        slug: 'invalid slug',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([expect.objectContaining({ field: 'slug' })]),
        }),
      );
      expect(productsService.update).not.toHaveBeenCalled();
    });

    it('should return validation error on CatalogError from service', async () => {
      productsService.update.mockRejectedValue(new CatalogError('Duplicate slug'));

      const result = await resolver.updateProduct('prod-1', { name: 'Test' } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Duplicate slug',
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'id', message: 'Duplicate slug' }],
        }),
      );
    });

    it('should rethrow non-CatalogError', async () => {
      productsService.update.mockRejectedValue(new Error('Unexpected'));

      await expect(resolver.updateProduct('prod-1', { name: 'Test' } as never)).rejects.toThrow(
        'Unexpected',
      );
    });
  });

  // ── publishProduct ────────────────────────────────────────

  describe('publishProduct', () => {
    it('returns success with published product', async () => {
      const published = { ...mockProduct, status: 'ACTIVE' };
      productsService.publish.mockResolvedValue(published as never);

      const result = await resolver.publishProduct('prod-1');

      expect(result).toEqual(
        expect.objectContaining({
          product: expect.objectContaining({ id: 'prod-1', status: 'ACTIVE' }),
        }),
      );
    });

    it('returns NOT_FOUND when service returns null', async () => {
      productsService.publish.mockResolvedValue(null);

      const result = await resolver.publishProduct('missing-id');

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Product not found',
          code: 'NOT_FOUND',
          entity: 'Product',
          entityId: 'missing-id',
        }),
      );
    });

    it('returns validation error on CatalogError', async () => {
      productsService.publish.mockRejectedValue(
        new CatalogError('Only DRAFT products can be published'),
      );

      const result = await resolver.publishProduct('prod-1');

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Only DRAFT products can be published',
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'status', message: 'Only DRAFT products can be published' }],
        }),
      );
    });

    it('should rethrow non-CatalogError', async () => {
      productsService.publish.mockRejectedValue(new Error('Timeout'));

      await expect(resolver.publishProduct('prod-1')).rejects.toThrow('Timeout');
    });
  });

  // ── archiveProduct ────────────────────────────────────────

  describe('archiveProduct', () => {
    it('returns success with archived product', async () => {
      const archived = { ...mockProduct, status: 'ARCHIVED' };
      productsService.archive.mockResolvedValue(archived as never);

      const result = await resolver.archiveProduct('prod-1');

      expect(result).toEqual(
        expect.objectContaining({
          product: expect.objectContaining({ id: 'prod-1', status: 'ARCHIVED' }),
        }),
      );
    });

    it('returns NOT_FOUND when service returns null', async () => {
      productsService.archive.mockResolvedValue(null);

      const result = await resolver.archiveProduct('missing-id');

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Product not found',
          code: 'NOT_FOUND',
          entity: 'Product',
          entityId: 'missing-id',
        }),
      );
    });

    it('should return validation error on CatalogError', async () => {
      productsService.archive.mockRejectedValue(
        new CatalogError('Only ACTIVE products can be archived'),
      );

      const result = await resolver.archiveProduct('prod-1');

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Only ACTIVE products can be archived',
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'status', message: 'Only ACTIVE products can be archived' }],
        }),
      );
    });

    it('should rethrow non-CatalogError', async () => {
      productsService.archive.mockRejectedValue(new Error('Disk full'));

      await expect(resolver.archiveProduct('prod-1')).rejects.toThrow('Disk full');
    });
  });

  // ── deleteProduct ─────────────────────────────────────────

  describe('deleteProduct', () => {
    it('returns success when product is deleted', async () => {
      productsService.delete.mockResolvedValue(true);

      const result = await resolver.deleteProduct('prod-1');

      expect(result).toEqual({ success: true });
    });

    it('returns NOT_FOUND when service returns false', async () => {
      productsService.delete.mockResolvedValue(false);

      const result = await resolver.deleteProduct('missing-id');

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Product not found',
          code: 'NOT_FOUND',
          entity: 'Product',
          entityId: 'missing-id',
        }),
      );
    });
  });

  // ── priceRange field resolver ─────────────────────────────

  describe('priceRange', () => {
    it('returns min and max when variants have prices', () => {
      const product = {
        ...mockProduct,
        variants: [
          {
            id: 'v-1',
            prices: [
              { amount: 1000, currencyCode: 'USD' },
              { amount: 2500, currencyCode: 'USD' },
            ],
          },
          {
            id: 'v-2',
            prices: [
              { amount: 500, currencyCode: 'USD' },
              { amount: 3000, currencyCode: 'USD' },
            ],
          },
        ],
      };

      const result = resolver.priceRange(product as never);

      expect(result).toEqual({
        min: { amount: 500, currency: 'USD' },
        max: { amount: 3000, currency: 'USD' },
      });
    });

    it('returns null when no variants have prices', () => {
      const result = resolver.priceRange(mockProduct as never);

      expect(result).toBeNull();
    });
  });
});
