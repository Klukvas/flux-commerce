import { VariantsResolver } from './variants.resolver';
import { VariantsService } from '../services/variants.service';
import { CatalogError } from '../services/categories.service';

describe('VariantsResolver', () => {
  let resolver: VariantsResolver;
  let variantsService: jest.Mocked<VariantsService>;

  const mockVariant = {
    id: 'var-1',
    productId: 'prod-1',
    sku: 'TSH-BLK-M',
    name: 'Black / Medium',
    weight: 200,
    prices: [
      { id: 'p-1', variantId: 'var-1', currencyCode: 'USD', amount: 2999, priceListId: null },
    ],
    media: [],
    optionValues: [],
    attributeValues: [],
  };

  beforeEach(() => {
    variantsService = {
      findByProductId: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    } as unknown as jest.Mocked<VariantsService>;

    resolver = new VariantsResolver(variantsService);
  });

  describe('createProductVariant', () => {
    const validInput = {
      sku: 'TSH-BLK-M',
      name: 'Black / Medium',
      prices: [{ currencyCode: 'USD', amount: 2999 }],
    };

    it('should create variant and return mapped result', async () => {
      const serviceVariant = {
        ...mockVariant,
        optionValues: [
          { optionValue: { id: 'ov-1', value: 'Black' } },
          { optionValue: { id: 'ov-2', value: 'Medium' } },
        ],
      };
      variantsService.create.mockResolvedValue(serviceVariant as never);

      const result = await resolver.createProductVariant('prod-1', validInput);

      expect(variantsService.create).toHaveBeenCalledWith('prod-1', {
        sku: 'TSH-BLK-M',
        name: 'Black / Medium',
        prices: [{ currencyCode: 'USD', amount: 2999 }],
      });
      expect(result).toEqual({
        variant: expect.objectContaining({
          id: 'var-1',
          optionValues: [
            { id: 'ov-1', value: 'Black' },
            { id: 'ov-2', value: 'Medium' },
          ],
        }),
      });
    });

    it('should return VALIDATION_ERROR when SKU is empty', async () => {
      const invalidInput = {
        sku: '',
        name: 'Test',
        prices: [{ currencyCode: 'USD', amount: 100 }],
      };

      const result = await resolver.createProductVariant('prod-1', invalidInput);

      expect(result).toEqual({
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: expect.arrayContaining([expect.objectContaining({ field: 'sku' })]),
      });
      expect(variantsService.create).not.toHaveBeenCalled();
    });

    it('should return NOT_FOUND when CatalogError contains "not found"', async () => {
      variantsService.create.mockRejectedValue(new CatalogError('Product not found'));

      const result = await resolver.createProductVariant('prod-1', validInput);

      expect(result).toEqual({
        message: 'Product not found',
        code: 'NOT_FOUND',
        entity: 'Product',
        entityId: 'prod-1',
      });
    });

    it('should return VALIDATION_ERROR for non-not-found CatalogError', async () => {
      variantsService.create.mockRejectedValue(new CatalogError('Duplicate SKU'));

      const result = await resolver.createProductVariant('prod-1', validInput);

      expect(result).toEqual({
        message: 'Duplicate SKU',
        code: 'VALIDATION_ERROR',
        fields: [{ field: 'sku', message: 'Duplicate SKU' }],
      });
    });

    it('should rethrow non-CatalogError', async () => {
      variantsService.create.mockRejectedValue(new Error('Connection lost'));

      await expect(resolver.createProductVariant('prod-1', validInput)).rejects.toThrow(
        'Connection lost',
      );
    });
  });

  describe('updateProductVariant', () => {
    const validInput = { name: 'Updated Name' };

    it('should update variant and return mapped result', async () => {
      const serviceVariant = {
        ...mockVariant,
        name: 'Updated Name',
        optionValues: [{ optionValue: { id: 'ov-1', value: 'Black' } }],
      };
      variantsService.update.mockResolvedValue(serviceVariant as never);

      const result = await resolver.updateProductVariant('var-1', validInput);

      expect(variantsService.update).toHaveBeenCalledWith('var-1', { name: 'Updated Name' });
      expect(result).toEqual({
        variant: expect.objectContaining({
          name: 'Updated Name',
          optionValues: [{ id: 'ov-1', value: 'Black' }],
        }),
      });
    });

    it('should return NOT_FOUND when service returns null', async () => {
      variantsService.update.mockResolvedValue(null as never);

      const result = await resolver.updateProductVariant('var-999', validInput);

      expect(result).toEqual({
        message: 'Variant not found',
        code: 'NOT_FOUND',
        entity: 'ProductVariant',
        entityId: 'var-999',
      });
    });

    it('should return VALIDATION_ERROR on CatalogError', async () => {
      variantsService.update.mockRejectedValue(new CatalogError('SKU already exists'));

      const result = await resolver.updateProductVariant('var-1', validInput);

      expect(result).toEqual({
        message: 'SKU already exists',
        code: 'VALIDATION_ERROR',
        fields: [{ field: 'id', message: 'SKU already exists' }],
      });
    });

    it('should return VALIDATION_ERROR when input is invalid', async () => {
      const result = await resolver.updateProductVariant('var-1', { name: '' });

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
        }),
      );
      expect(variantsService.update).not.toHaveBeenCalled();
    });

    it('should rethrow non-CatalogError from update', async () => {
      variantsService.update.mockRejectedValue(new Error('Server error'));

      await expect(resolver.updateProductVariant('var-1', { name: 'Updated' })).rejects.toThrow(
        'Server error',
      );
    });
  });

  describe('deleteProductVariant', () => {
    it('should delete variant and return success', async () => {
      variantsService.delete.mockResolvedValue(true as never);

      const result = await resolver.deleteProductVariant('var-1');

      expect(variantsService.delete).toHaveBeenCalledWith('var-1');
      expect(result).toEqual({ success: true });
    });

    it('should return NOT_FOUND when service returns false', async () => {
      variantsService.delete.mockResolvedValue(false as never);

      const result = await resolver.deleteProductVariant('var-999');

      expect(result).toEqual({
        message: 'Variant not found',
        code: 'NOT_FOUND',
        entity: 'ProductVariant',
        entityId: 'var-999',
      });
    });
  });
});
