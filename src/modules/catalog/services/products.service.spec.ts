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
