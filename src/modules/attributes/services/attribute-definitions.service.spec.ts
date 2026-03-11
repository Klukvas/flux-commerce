import { AttributeDefinitionsService } from './attribute-definitions.service';
import { AttributeCacheService } from './attribute-cache.service';
import { NotFoundError } from '../../../common/errors/not-found.error';
import { ValidationError } from '../../../common/errors/validation.error';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service';

describe('AttributeDefinitionsService', () => {
  let service: AttributeDefinitionsService;
  let prisma: jest.Mocked<PrismaService>;
  let attributeCache: jest.Mocked<AttributeCacheService>;

  const mockDefinition = {
    id: 'def-1',
    name: 'Color',
    slug: 'color',
    type: 'SELECT' as const,
    isFilterable: true,
    isVisible: true,
    position: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    options: [
      { id: 'opt-1', attributeDefinitionId: 'def-1', label: 'Red', value: 'red', position: 0 },
    ],
  };

  beforeEach(() => {
    prisma = {
      attributeDefinition: {
        findMany: jest.fn(),
        count: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      attributeOption: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      productAttributeValue: {
        count: jest.fn(),
      },
      variantAttributeValue: {
        count: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    attributeCache = {
      getList: jest.fn().mockResolvedValue(null),
      setList: jest.fn().mockResolvedValue(undefined),
      getById: jest.fn().mockResolvedValue(null),
      getBySlug: jest.fn().mockResolvedValue(null),
      setOne: jest.fn().mockResolvedValue(undefined),
      invalidateAll: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<AttributeCacheService>;

    service = new AttributeDefinitionsService(prisma, attributeCache);
  });

  describe('findAll', () => {
    it('should return paginated definitions', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockResolvedValue([mockDefinition]);
      (prisma.attributeDefinition.count as jest.Mock).mockResolvedValue(1);

      const result = await service.findAll(1, 20);
      expect(result.definitions).toHaveLength(1);
      expect(result.total).toBe(1);
    });

    it('should pass correct pagination args to Prisma', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.attributeDefinition.count as jest.Mock).mockResolvedValue(0);

      await service.findAll(3, 10);
      expect(prisma.attributeDefinition.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 20, take: 10 }),
      );
    });

    it('should cap limit at 100', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.attributeDefinition.count as jest.Mock).mockResolvedValue(0);

      await service.findAll(1, 500);
      expect(prisma.attributeDefinition.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 100 }),
      );
    });

    it('should return cached list on cache hit', async () => {
      const cachedResult = { definitions: [mockDefinition], total: 1 };
      (attributeCache.getList as jest.Mock).mockResolvedValue(cachedResult);

      const result = await service.findAll(1, 20);
      expect(result).toEqual(cachedResult);
      expect(prisma.attributeDefinition.findMany).not.toHaveBeenCalled();
    });

    it('should populate cache on cache miss', async () => {
      (prisma.attributeDefinition.findMany as jest.Mock).mockResolvedValue([mockDefinition]);
      (prisma.attributeDefinition.count as jest.Mock).mockResolvedValue(1);

      await service.findAll(1, 20);
      expect(attributeCache.setList).toHaveBeenCalledWith(1, 20, {
        definitions: [mockDefinition],
        total: 1,
      });
    });
  });

  describe('findById', () => {
    it('should return definition with options', async () => {
      (prisma.attributeDefinition.findUnique as jest.Mock).mockResolvedValue(mockDefinition);

      const result = await service.findById('def-1');
      expect(result).toEqual(mockDefinition);
    });

    it('should return null for non-existent id', async () => {
      (prisma.attributeDefinition.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.findById('missing');
      expect(result).toBeNull();
    });

    it('should return cached definition on cache hit', async () => {
      (attributeCache.getById as jest.Mock).mockResolvedValue(mockDefinition);

      const result = await service.findById('def-1');
      expect(result).toEqual(mockDefinition);
      expect(prisma.attributeDefinition.findUnique).not.toHaveBeenCalled();
    });

    it('should populate cache on cache miss', async () => {
      (prisma.attributeDefinition.findUnique as jest.Mock).mockResolvedValue(mockDefinition);

      await service.findById('def-1');
      expect(attributeCache.setOne).toHaveBeenCalledWith('def-1', 'color', mockDefinition);
    });
  });

  describe('create', () => {
    it('should create with auto-generated slug', async () => {
      (prisma.attributeDefinition.create as jest.Mock).mockResolvedValue(mockDefinition);

      const result = await service.create({
        name: 'Color',
        type: 'SELECT',
      });

      expect(result).toEqual(mockDefinition);
      expect(prisma.attributeDefinition.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ slug: 'color' }),
        }),
      );
    });

    it('should use provided slug', async () => {
      (prisma.attributeDefinition.create as jest.Mock).mockResolvedValue(mockDefinition);

      await service.create({
        name: 'Color',
        slug: 'custom-slug',
        type: 'SELECT',
      });

      expect(prisma.attributeDefinition.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ slug: 'custom-slug' }),
        }),
      );
    });

    it('should throw ValidationError on duplicate slug (P2002)', async () => {
      const p2002 = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '5.0.0',
      });
      (prisma.attributeDefinition.create as jest.Mock).mockRejectedValue(p2002);

      await expect(service.create({ name: 'Color', type: 'SELECT' })).rejects.toThrow(
        ValidationError,
      );
    });

    it('should throw ValidationError when name produces empty slug', async () => {
      await expect(service.create({ name: '---', type: 'TEXT' })).rejects.toThrow(ValidationError);
    });

    it('should invalidate cache after create', async () => {
      (prisma.attributeDefinition.create as jest.Mock).mockResolvedValue(mockDefinition);

      await service.create({ name: 'Color', type: 'SELECT' });
      expect(attributeCache.invalidateAll).toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('should update existing definition', async () => {
      (prisma.attributeDefinition.findUnique as jest.Mock).mockResolvedValue(mockDefinition);
      (prisma.attributeDefinition.update as jest.Mock).mockResolvedValue({
        ...mockDefinition,
        name: 'Updated Color',
      });

      const result = await service.update('def-1', { name: 'Updated Color' });
      expect(result?.name).toBe('Updated Color');
    });

    it('should return null for non-existent definition', async () => {
      (prisma.attributeDefinition.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.update('missing', { name: 'test' });
      expect(result).toBeNull();
    });

    it('should invalidate cache after update', async () => {
      (prisma.attributeDefinition.findUnique as jest.Mock).mockResolvedValue(mockDefinition);
      (prisma.attributeDefinition.update as jest.Mock).mockResolvedValue(mockDefinition);

      await service.update('def-1', { name: 'Updated' });
      expect(attributeCache.invalidateAll).toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    it('should delete unused definition', async () => {
      (prisma.attributeDefinition.findUnique as jest.Mock).mockResolvedValue(mockDefinition);
      (prisma.productAttributeValue.count as jest.Mock).mockResolvedValue(0);
      (prisma.variantAttributeValue.count as jest.Mock).mockResolvedValue(0);
      (prisma.attributeDefinition.delete as jest.Mock).mockResolvedValue(mockDefinition);

      const result = await service.delete('def-1');
      expect(result).toBe(true);
    });

    it('should throw ValidationError if definition is in use by products', async () => {
      (prisma.attributeDefinition.findUnique as jest.Mock).mockResolvedValue(mockDefinition);
      (prisma.productAttributeValue.count as jest.Mock).mockResolvedValue(3);
      (prisma.variantAttributeValue.count as jest.Mock).mockResolvedValue(0);

      await expect(service.delete('def-1')).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError if definition is in use by variants', async () => {
      (prisma.attributeDefinition.findUnique as jest.Mock).mockResolvedValue(mockDefinition);
      (prisma.productAttributeValue.count as jest.Mock).mockResolvedValue(0);
      (prisma.variantAttributeValue.count as jest.Mock).mockResolvedValue(2);

      await expect(service.delete('def-1')).rejects.toThrow(ValidationError);
    });

    it('should return false for non-existent definition', async () => {
      (prisma.attributeDefinition.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.delete('missing');
      expect(result).toBe(false);
    });

    it('should invalidate cache after delete', async () => {
      (prisma.attributeDefinition.findUnique as jest.Mock).mockResolvedValue(mockDefinition);
      (prisma.productAttributeValue.count as jest.Mock).mockResolvedValue(0);
      (prisma.variantAttributeValue.count as jest.Mock).mockResolvedValue(0);
      (prisma.attributeDefinition.delete as jest.Mock).mockResolvedValue(mockDefinition);

      await service.delete('def-1');
      expect(attributeCache.invalidateAll).toHaveBeenCalled();
    });
  });

  describe('createOption', () => {
    it('should create option for SELECT definition', async () => {
      (prisma.attributeDefinition.findUnique as jest.Mock).mockResolvedValue(mockDefinition);
      (prisma.attributeOption.create as jest.Mock).mockResolvedValue({
        id: 'opt-2',
        attributeDefinitionId: 'def-1',
        label: 'Blue',
        value: 'blue',
        position: 1,
      });

      const result = await service.createOption('def-1', { label: 'Blue', value: 'blue' });
      expect(result.value).toBe('blue');
    });

    it('should throw NotFoundError for non-existent definition', async () => {
      (prisma.attributeDefinition.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        service.createOption('missing', { label: 'Blue', value: 'blue' }),
      ).rejects.toThrow(NotFoundError);
    });

    it('should throw ValidationError for non-SELECT/MULTI_SELECT definition', async () => {
      (prisma.attributeDefinition.findUnique as jest.Mock).mockResolvedValue({
        ...mockDefinition,
        type: 'TEXT',
      });

      await expect(service.createOption('def-1', { label: 'Blue', value: 'blue' })).rejects.toThrow(
        ValidationError,
      );
    });

    it('should throw ValidationError on duplicate option value (P2002)', async () => {
      (prisma.attributeDefinition.findUnique as jest.Mock).mockResolvedValue(mockDefinition);
      const p2002 = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '5.0.0',
      });
      (prisma.attributeOption.create as jest.Mock).mockRejectedValue(p2002);

      await expect(service.createOption('def-1', { label: 'Red', value: 'red' })).rejects.toThrow(
        ValidationError,
      );
    });

    it('should invalidate cache after createOption', async () => {
      (prisma.attributeDefinition.findUnique as jest.Mock).mockResolvedValue(mockDefinition);
      (prisma.attributeOption.create as jest.Mock).mockResolvedValue({
        id: 'opt-2',
        attributeDefinitionId: 'def-1',
        label: 'Blue',
        value: 'blue',
        position: 1,
      });

      await service.createOption('def-1', { label: 'Blue', value: 'blue' });
      expect(attributeCache.invalidateAll).toHaveBeenCalled();
    });
  });

  describe('updateOption', () => {
    it('should update existing option', async () => {
      const existingOption = {
        id: 'opt-1',
        label: 'Red',
        value: 'red',
        position: 0,
        attributeDefinitionId: 'def-1',
      };
      (prisma.attributeOption.findUnique as jest.Mock).mockResolvedValue(existingOption);
      (prisma.attributeOption.update as jest.Mock).mockResolvedValue({
        ...existingOption,
        label: 'Dark Red',
      });

      const result = await service.updateOption('opt-1', { label: 'Dark Red' });
      expect(result?.label).toBe('Dark Red');
    });

    it('should return null for non-existent option', async () => {
      (prisma.attributeOption.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.updateOption('missing', { label: 'test' });
      expect(result).toBeNull();
    });

    it('should invalidate cache after updateOption', async () => {
      const existingOption = {
        id: 'opt-1',
        label: 'Red',
        value: 'red',
        position: 0,
        attributeDefinitionId: 'def-1',
      };
      (prisma.attributeOption.findUnique as jest.Mock).mockResolvedValue(existingOption);
      (prisma.attributeOption.update as jest.Mock).mockResolvedValue(existingOption);

      await service.updateOption('opt-1', { label: 'Dark Red' });
      expect(attributeCache.invalidateAll).toHaveBeenCalled();
    });
  });

  describe('deleteOption', () => {
    const existingOption = {
      id: 'opt-1',
      label: 'Red',
      value: 'red',
      position: 0,
      attributeDefinitionId: 'def-1',
      attributeDefinition: mockDefinition,
    };

    it('should delete unused option', async () => {
      (prisma.attributeOption.findUnique as jest.Mock).mockResolvedValue(existingOption);
      (prisma.productAttributeValue.count as jest.Mock).mockResolvedValue(0);
      (prisma.variantAttributeValue.count as jest.Mock).mockResolvedValue(0);
      (prisma.attributeOption.delete as jest.Mock).mockResolvedValue(existingOption);

      const result = await service.deleteOption('opt-1');
      expect(result).toBe(true);
      expect(prisma.attributeOption.delete).toHaveBeenCalledWith({ where: { id: 'opt-1' } });
    });

    it('should return false for non-existent option', async () => {
      (prisma.attributeOption.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.deleteOption('missing');
      expect(result).toBe(false);
    });

    it('should throw ValidationError if option is used by product attribute values', async () => {
      (prisma.attributeOption.findUnique as jest.Mock).mockResolvedValue(existingOption);
      (prisma.productAttributeValue.count as jest.Mock).mockResolvedValue(2);
      (prisma.variantAttributeValue.count as jest.Mock).mockResolvedValue(0);

      await expect(service.deleteOption('opt-1')).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError if option is used by variant attribute values', async () => {
      (prisma.attributeOption.findUnique as jest.Mock).mockResolvedValue(existingOption);
      (prisma.productAttributeValue.count as jest.Mock).mockResolvedValue(0);
      (prisma.variantAttributeValue.count as jest.Mock).mockResolvedValue(3);

      await expect(service.deleteOption('opt-1')).rejects.toThrow(ValidationError);
    });

    it('should check both product and variant usage in parallel', async () => {
      (prisma.attributeOption.findUnique as jest.Mock).mockResolvedValue(existingOption);
      (prisma.productAttributeValue.count as jest.Mock).mockResolvedValue(0);
      (prisma.variantAttributeValue.count as jest.Mock).mockResolvedValue(0);
      (prisma.attributeOption.delete as jest.Mock).mockResolvedValue(existingOption);

      await service.deleteOption('opt-1');

      expect(prisma.productAttributeValue.count).toHaveBeenCalledWith({
        where: {
          attributeDefinitionId: 'def-1',
          value: { equals: 'red' },
        },
      });
      expect(prisma.variantAttributeValue.count).toHaveBeenCalledWith({
        where: {
          attributeDefinitionId: 'def-1',
          value: { equals: 'red' },
        },
      });
    });

    it('should invalidate cache after deleteOption', async () => {
      (prisma.attributeOption.findUnique as jest.Mock).mockResolvedValue(existingOption);
      (prisma.productAttributeValue.count as jest.Mock).mockResolvedValue(0);
      (prisma.variantAttributeValue.count as jest.Mock).mockResolvedValue(0);
      (prisma.attributeOption.delete as jest.Mock).mockResolvedValue(existingOption);

      await service.deleteOption('opt-1');
      expect(attributeCache.invalidateAll).toHaveBeenCalled();
    });
  });
});
