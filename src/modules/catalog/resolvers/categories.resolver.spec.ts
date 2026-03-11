import { CategoriesResolver } from './categories.resolver';
import { CategoriesService, CatalogError } from '../services/categories.service';

describe('CategoriesResolver', () => {
  let resolver: CategoriesResolver;
  let categoriesService: jest.Mocked<CategoriesService>;

  const mockCategory = {
    id: 'cat-1',
    slug: 'electronics',
    name: 'Electronics',
    description: 'Electronic devices',
    parentId: null,
    position: 0,
    children: [],
  };

  beforeEach(() => {
    categoriesService = {
      findAll: jest.fn(),
      findBySlug: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    } as unknown as jest.Mocked<CategoriesService>;

    resolver = new CategoriesResolver(categoriesService);
  });

  describe('categories', () => {
    it('should delegate to service.findAll with optional parentId', async () => {
      categoriesService.findAll.mockResolvedValue([mockCategory] as never);

      const result = await resolver.categories('parent-1');

      expect(result).toEqual([mockCategory]);
      expect(categoriesService.findAll).toHaveBeenCalledWith('parent-1', undefined);
    });
  });

  describe('category', () => {
    it('should delegate to service.findBySlug', async () => {
      categoriesService.findBySlug.mockResolvedValue(mockCategory as never);

      const result = await resolver.category('electronics');

      expect(result).toEqual(mockCategory);
      expect(categoriesService.findBySlug).toHaveBeenCalledWith('electronics', undefined);
    });
  });

  describe('categoryById', () => {
    it('should delegate to service.findById', async () => {
      categoriesService.findById.mockResolvedValue(mockCategory as never);

      const result = await resolver.categoryById('cat-1');

      expect(result).toEqual(mockCategory);
      expect(categoriesService.findById).toHaveBeenCalledWith('cat-1', undefined);
    });

    it('should return null when not found', async () => {
      categoriesService.findById.mockResolvedValue(null);

      const result = await resolver.categoryById('missing');

      expect(result).toBeNull();
    });
  });

  describe('productCount', () => {
    it('should return count from _count.products', () => {
      const category = { ...mockCategory, _count: { products: 5 } };
      expect(resolver.productCount(category as never)).toBe(5);
    });

    it('should return 0 when _count is missing', () => {
      expect(resolver.productCount(mockCategory as never)).toBe(0);
    });
  });

  describe('createCategory', () => {
    it('should return success payload with created category', async () => {
      categoriesService.create.mockResolvedValue(mockCategory as never);

      const result = await resolver.createCategory({
        name: 'Electronics',
        description: 'Electronic devices',
      });

      expect(result).toEqual({ category: mockCategory });
      expect(categoriesService.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Electronics' }),
        undefined,
      );
    });

    it('should return validation error when name is empty', async () => {
      const result = await resolver.createCategory({
        name: '',
      });

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([expect.objectContaining({ field: 'name' })]),
        }),
      );
      expect(categoriesService.create).not.toHaveBeenCalled();
    });

    it('should return validation error when service throws CatalogError', async () => {
      categoriesService.create.mockRejectedValue(new CatalogError('Parent category not found'));

      const result = await resolver.createCategory({
        name: 'Sub Category',
        parentId: 'missing-parent',
      });

      expect(result).toEqual({
        message: 'Parent category not found',
        code: 'VALIDATION_ERROR',
        fields: [{ field: 'parentId', message: 'Parent category not found' }],
      });
    });

    it('should rethrow non-CatalogError', async () => {
      categoriesService.create.mockRejectedValue(new Error('DB error'));

      await expect(resolver.createCategory({ name: 'Valid Name' })).rejects.toThrow('DB error');
    });
  });

  describe('updateCategory', () => {
    it('should return success payload with updated category', async () => {
      const updated = { ...mockCategory, name: 'Updated Electronics' };
      categoriesService.update.mockResolvedValue(updated as never);

      const result = await resolver.updateCategory('cat-1', {
        name: 'Updated Electronics',
      });

      expect(result).toEqual({ category: updated });
      expect(categoriesService.update).toHaveBeenCalledWith(
        'cat-1',
        expect.objectContaining({ name: 'Updated Electronics' }),
        undefined,
      );
    });

    it('should return NOT_FOUND when service returns null', async () => {
      categoriesService.update.mockResolvedValue(null);

      const result = await resolver.updateCategory('missing-id', {
        name: 'Updated',
      });

      expect(result).toEqual({
        message: 'Category not found',
        code: 'NOT_FOUND',
        entity: 'Category',
        entityId: 'missing-id',
      });
    });

    it('should return validation error when service throws CatalogError', async () => {
      categoriesService.update.mockRejectedValue(
        new CatalogError('Category cannot be its own parent'),
      );

      const result = await resolver.updateCategory('cat-1', {
        parentId: 'cat-1',
      });

      expect(result).toEqual({
        message: 'Category cannot be its own parent',
        code: 'VALIDATION_ERROR',
        fields: [{ field: 'parentId', message: 'Category cannot be its own parent' }],
      });
    });

    it('should return validation error when name is empty', async () => {
      const result = await resolver.updateCategory('cat-1', { name: '' });

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([expect.objectContaining({ field: 'name' })]),
        }),
      );
      expect(categoriesService.update).not.toHaveBeenCalled();
    });

    it('should rethrow non-CatalogError from update', async () => {
      categoriesService.update.mockRejectedValue(new Error('Timeout'));

      await expect(resolver.updateCategory('cat-1', { name: 'Valid' })).rejects.toThrow('Timeout');
    });
  });

  describe('deleteCategory', () => {
    it('should return success payload when deleted', async () => {
      categoriesService.delete.mockResolvedValue(true);

      const result = await resolver.deleteCategory('cat-1');

      expect(result).toEqual({ success: true });
      expect(categoriesService.delete).toHaveBeenCalledWith('cat-1', undefined);
    });

    it('should return NOT_FOUND when service returns false', async () => {
      categoriesService.delete.mockResolvedValue(false);

      const result = await resolver.deleteCategory('missing-id');

      expect(result).toEqual({
        message: 'Category not found',
        code: 'NOT_FOUND',
        entity: 'Category',
        entityId: 'missing-id',
      });
    });

    it('should return validation error when service throws CatalogError (has children)', async () => {
      categoriesService.delete.mockRejectedValue(
        new CatalogError('Cannot delete category that has children. Delete children first.'),
      );

      const result = await resolver.deleteCategory('cat-1');

      expect(result).toEqual({
        message: 'Cannot delete category that has children. Delete children first.',
        code: 'VALIDATION_ERROR',
        fields: [
          {
            field: 'id',
            message: 'Cannot delete category that has children. Delete children first.',
          },
        ],
      });
    });

    it('should rethrow non-CatalogError', async () => {
      categoriesService.delete.mockRejectedValue(new Error('Fatal'));

      await expect(resolver.deleteCategory('cat-1')).rejects.toThrow('Fatal');
    });
  });
});
