import { AttributeDefinitionsResolver } from './attribute-definitions.resolver';
import { AttributeDefinitionsService } from '../services/attribute-definitions.service';
import { NotFoundError } from '../../../common/errors/not-found.error';
import { ValidationError } from '../../../common/errors/validation.error';

describe('AttributeDefinitionsResolver', () => {
  let resolver: AttributeDefinitionsResolver;
  let service: jest.Mocked<AttributeDefinitionsService>;

  const mockDefinition = {
    id: 'attr-1',
    name: 'Color',
    slug: 'color',
    type: 'SELECT',
    isFilterable: true,
    isVisible: true,
    position: 0,
    options: [],
  };

  const mockOption = {
    id: 'opt-1',
    label: 'Red',
    value: 'red',
    position: 0,
    definitionId: 'attr-1',
  };

  beforeEach(() => {
    service = {
      findAll: jest.fn(),
      findById: jest.fn(),
      findBySlug: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      createOption: jest.fn(),
      updateOption: jest.fn(),
      deleteOption: jest.fn(),
    } as unknown as jest.Mocked<AttributeDefinitionsService>;

    resolver = new AttributeDefinitionsResolver(service);
  });

  // ── attributeDefinitions query ────────────────────────────

  describe('attributeDefinitions', () => {
    it('returns paginated definitions with pageInfo', async () => {
      service.findAll.mockResolvedValue({
        definitions: [mockDefinition],
        total: 1,
      } as never);

      const result = await resolver.attributeDefinitions(1, 20);

      expect(result.definitions).toHaveLength(1);
      expect(result.pageInfo).toEqual({
        total: 1,
        page: 1,
        limit: 20,
        hasNextPage: false,
        hasPreviousPage: false,
      });
    });

    it('clamps page to minimum of 1', async () => {
      service.findAll.mockResolvedValue({
        definitions: [],
        total: 0,
      } as never);

      await resolver.attributeDefinitions(0, 20);

      expect(service.findAll).toHaveBeenCalledWith(1, 20);
    });

    it('clamps limit to maximum of 100', async () => {
      service.findAll.mockResolvedValue({
        definitions: [],
        total: 0,
      } as never);

      await resolver.attributeDefinitions(1, 200);

      expect(service.findAll).toHaveBeenCalledWith(1, 100);
    });

    it('clamps limit to minimum of 1', async () => {
      service.findAll.mockResolvedValue({
        definitions: [],
        total: 0,
      } as never);

      await resolver.attributeDefinitions(1, 0);

      expect(service.findAll).toHaveBeenCalledWith(1, 1);
    });

    it('computes hasNextPage correctly', async () => {
      service.findAll.mockResolvedValue({
        definitions: Array(20).fill(mockDefinition),
        total: 50,
      } as never);

      const result = await resolver.attributeDefinitions(1, 20);

      expect(result.pageInfo.hasNextPage).toBe(true);
      expect(result.pageInfo.hasPreviousPage).toBe(false);
    });

    it('computes hasPreviousPage correctly', async () => {
      service.findAll.mockResolvedValue({
        definitions: [],
        total: 50,
      } as never);

      const result = await resolver.attributeDefinitions(3, 20);

      expect(result.pageInfo.hasPreviousPage).toBe(true);
    });

    it('uses default values when arguments are undefined', async () => {
      service.findAll.mockResolvedValue({
        definitions: [],
        total: 0,
      } as never);

      await resolver.attributeDefinitions(undefined, undefined);

      expect(service.findAll).toHaveBeenCalledWith(1, 20);
    });
  });

  // ── attributeDefinition query ─────────────────────────────

  describe('attributeDefinition', () => {
    it('returns definition by id', async () => {
      service.findById.mockResolvedValue(mockDefinition as never);

      const result = await resolver.attributeDefinition('attr-1', undefined);

      expect(service.findById).toHaveBeenCalledWith('attr-1');
      expect(result).toEqual(mockDefinition);
    });

    it('returns definition by slug', async () => {
      service.findBySlug.mockResolvedValue(mockDefinition as never);

      const result = await resolver.attributeDefinition(undefined, 'color');

      expect(service.findBySlug).toHaveBeenCalledWith('color');
      expect(result).toEqual(mockDefinition);
    });

    it('prefers id over slug when both are provided', async () => {
      service.findById.mockResolvedValue(mockDefinition as never);

      await resolver.attributeDefinition('attr-1', 'color');

      expect(service.findById).toHaveBeenCalledWith('attr-1');
      expect(service.findBySlug).not.toHaveBeenCalled();
    });

    it('throws when neither id nor slug is provided', async () => {
      await expect(
        resolver.attributeDefinition(undefined, undefined),
      ).rejects.toThrow('Either id or slug must be provided');
    });

    it('returns null when definition is not found', async () => {
      service.findById.mockResolvedValue(null);

      const result = await resolver.attributeDefinition('missing-id', undefined);

      expect(result).toBeNull();
    });
  });

  // ── createAttributeDefinition ─────────────────────────────

  describe('createAttributeDefinition', () => {
    const validInput = {
      name: 'Size',
      type: 'SELECT' as const,
    };

    it('returns success with created definition', async () => {
      service.create.mockResolvedValue(mockDefinition as never);

      const result = await resolver.createAttributeDefinition(validInput as never);

      expect(result).toEqual(
        expect.objectContaining({
          definition: expect.objectContaining({ id: 'attr-1' }),
        }),
      );
    });

    it('returns VALIDATION_ERROR for empty name', async () => {
      const result = await resolver.createAttributeDefinition({
        name: '',
        type: 'SELECT',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'name' }),
          ]),
        }),
      );
      expect(service.create).not.toHaveBeenCalled();
    });

    it('returns VALIDATION_ERROR for invalid type', async () => {
      const result = await resolver.createAttributeDefinition({
        name: 'Size',
        type: 'INVALID_TYPE',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'type' }),
          ]),
        }),
      );
    });

    it('returns VALIDATION_ERROR for invalid slug format', async () => {
      const result = await resolver.createAttributeDefinition({
        name: 'Size',
        type: 'SELECT',
        slug: 'Invalid Slug!',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'slug' }),
          ]),
        }),
      );
    });

    it('returns validation payload on ValidationError from service', async () => {
      service.create.mockRejectedValue(
        new ValidationError([{ field: 'slug', message: 'Slug already exists' }]),
      );

      const result = await resolver.createAttributeDefinition(validInput as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'slug', message: 'Slug already exists' }],
        }),
      );
    });

    it('rethrows non-ValidationError errors', async () => {
      service.create.mockRejectedValue(new Error('DB failure'));

      await expect(
        resolver.createAttributeDefinition(validInput as never),
      ).rejects.toThrow('DB failure');
    });
  });

  // ── updateAttributeDefinition ─────────────────────────────

  describe('updateAttributeDefinition', () => {
    it('returns success with updated definition', async () => {
      const updated = { ...mockDefinition, name: 'Updated Color' };
      service.update.mockResolvedValue(updated as never);

      const result = await resolver.updateAttributeDefinition(
        'attr-1',
        { name: 'Updated Color' } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          definition: expect.objectContaining({ name: 'Updated Color' }),
        }),
      );
    });

    it('returns NOT_FOUND when service returns null', async () => {
      service.update.mockResolvedValue(null);

      const result = await resolver.updateAttributeDefinition(
        'missing-id',
        { name: 'Test' } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Attribute definition not found',
          code: 'NOT_FOUND',
          entity: 'AttributeDefinition',
          entityId: 'missing-id',
        }),
      );
    });

    it('returns VALIDATION_ERROR for name that is too long', async () => {
      const result = await resolver.updateAttributeDefinition(
        'attr-1',
        { name: 'A'.repeat(101) } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'name' }),
          ]),
        }),
      );
      expect(service.update).not.toHaveBeenCalled();
    });

    it('returns VALIDATION_ERROR for negative position', async () => {
      const result = await resolver.updateAttributeDefinition(
        'attr-1',
        { position: -1 } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'position' }),
          ]),
        }),
      );
    });
  });

  // ── deleteAttributeDefinition ─────────────────────────────

  describe('deleteAttributeDefinition', () => {
    it('returns success when definition is deleted', async () => {
      service.delete.mockResolvedValue(true);

      const result = await resolver.deleteAttributeDefinition('attr-1');

      expect(result).toEqual({ success: true });
    });

    it('returns NOT_FOUND when service returns false', async () => {
      service.delete.mockResolvedValue(false as never);

      const result = await resolver.deleteAttributeDefinition('missing-id');

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Attribute definition not found',
          code: 'NOT_FOUND',
          entity: 'AttributeDefinition',
          entityId: 'missing-id',
        }),
      );
    });

    it('returns validation payload on ValidationError from service', async () => {
      service.delete.mockRejectedValue(
        new ValidationError([
          { field: 'id', message: 'Cannot delete: in use by products' },
        ]),
      );

      const result = await resolver.deleteAttributeDefinition('attr-1');

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'id', message: 'Cannot delete: in use by products' }],
        }),
      );
    });

    it('rethrows non-ValidationError errors', async () => {
      service.delete.mockRejectedValue(new Error('Timeout'));

      await expect(
        resolver.deleteAttributeDefinition('attr-1'),
      ).rejects.toThrow('Timeout');
    });
  });

  // ── createAttributeOption ─────────────────────────────────

  describe('createAttributeOption', () => {
    const validInput = { label: 'Red', value: 'red' };

    it('returns success with created option', async () => {
      service.createOption.mockResolvedValue(mockOption as never);

      const result = await resolver.createAttributeOption(
        'attr-1',
        validInput as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          option: expect.objectContaining({ id: 'opt-1', label: 'Red' }),
        }),
      );
    });

    it('returns VALIDATION_ERROR for empty label', async () => {
      const result = await resolver.createAttributeOption(
        'attr-1',
        { label: '', value: 'red' } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'label' }),
          ]),
        }),
      );
      expect(service.createOption).not.toHaveBeenCalled();
    });

    it('returns VALIDATION_ERROR for empty value', async () => {
      const result = await resolver.createAttributeOption(
        'attr-1',
        { label: 'Red', value: '' } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'value' }),
          ]),
        }),
      );
    });

    it('returns NOT_FOUND payload on NotFoundError from service', async () => {
      service.createOption.mockRejectedValue(
        new NotFoundError('AttributeDefinition', 'attr-missing'),
      );

      const result = await resolver.createAttributeOption(
        'attr-missing',
        validInput as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'NOT_FOUND',
          entity: 'AttributeDefinition',
          entityId: 'attr-missing',
        }),
      );
    });

    it('returns validation payload on ValidationError from service', async () => {
      service.createOption.mockRejectedValue(
        new ValidationError([{ field: 'value', message: 'Duplicate value' }]),
      );

      const result = await resolver.createAttributeOption(
        'attr-1',
        validInput as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'value', message: 'Duplicate value' }],
        }),
      );
    });

    it('rethrows non-domain errors', async () => {
      service.createOption.mockRejectedValue(new Error('Unexpected'));

      await expect(
        resolver.createAttributeOption('attr-1', validInput as never),
      ).rejects.toThrow('Unexpected');
    });
  });

  // ── updateAttributeOption ─────────────────────────────────

  describe('updateAttributeOption', () => {
    it('returns success with updated option', async () => {
      const updated = { ...mockOption, label: 'Blue' };
      service.updateOption.mockResolvedValue(updated as never);

      const result = await resolver.updateAttributeOption(
        'opt-1',
        { label: 'Blue' } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          option: expect.objectContaining({ label: 'Blue' }),
        }),
      );
    });

    it('returns NOT_FOUND when service returns null', async () => {
      service.updateOption.mockResolvedValue(null);

      const result = await resolver.updateAttributeOption(
        'missing-opt',
        { label: 'Blue' } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Attribute option not found',
          code: 'NOT_FOUND',
          entity: 'AttributeOption',
          entityId: 'missing-opt',
        }),
      );
    });

    it('returns VALIDATION_ERROR for label that is too long', async () => {
      const result = await resolver.updateAttributeOption(
        'opt-1',
        { label: 'A'.repeat(101) } as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'label' }),
          ]),
        }),
      );
      expect(service.updateOption).not.toHaveBeenCalled();
    });
  });

  // ── deleteAttributeOption ─────────────────────────────────

  describe('deleteAttributeOption', () => {
    it('returns success when option is deleted', async () => {
      service.deleteOption.mockResolvedValue(true);

      const result = await resolver.deleteAttributeOption('opt-1');

      expect(result).toEqual({ success: true });
    });

    it('returns NOT_FOUND when service returns false', async () => {
      service.deleteOption.mockResolvedValue(false as never);

      const result = await resolver.deleteAttributeOption('missing-opt');

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Attribute option not found',
          code: 'NOT_FOUND',
          entity: 'AttributeOption',
          entityId: 'missing-opt',
        }),
      );
    });

    it('returns validation payload on ValidationError from service', async () => {
      service.deleteOption.mockRejectedValue(
        new ValidationError([
          { field: 'id', message: 'Option is used by products' },
        ]),
      );

      const result = await resolver.deleteAttributeOption('opt-1');

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'id', message: 'Option is used by products' }],
        }),
      );
    });

    it('rethrows non-ValidationError errors', async () => {
      service.deleteOption.mockRejectedValue(new Error('Network error'));

      await expect(
        resolver.deleteAttributeOption('opt-1'),
      ).rejects.toThrow('Network error');
    });
  });
});
