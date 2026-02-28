import { AttributeValidationService } from './attribute-validation.service';
import type { AttributeDefinition, AttributeOption } from '@prisma/client';

type DefinitionWithOptions = AttributeDefinition & { options: AttributeOption[] };

function makeDef(
  type: string,
  options: { label: string; value: string }[] = [],
): DefinitionWithOptions {
  return {
    id: 'def-1',
    name: 'Test',
    slug: 'test',
    type: type as AttributeDefinition['type'],
    isFilterable: false,
    isVisible: true,
    position: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    options: options.map((o, i) => ({
      id: `opt-${i}`,
      attributeDefinitionId: 'def-1',
      label: o.label,
      value: o.value,
      position: i,
    })),
  };
}

describe('AttributeValidationService', () => {
  let service: AttributeValidationService;

  beforeEach(() => {
    service = new AttributeValidationService();
  });

  describe('TEXT', () => {
    const def = makeDef('TEXT');

    it('should accept a string value', () => {
      expect(service.validate(def, 'hello')).toEqual({ valid: true });
    });

    it('should reject a non-string value', () => {
      const result = service.validate(def, 123);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('string');
    });
  });

  describe('NUMBER', () => {
    const def = makeDef('NUMBER');

    it('should accept a number value', () => {
      expect(service.validate(def, 42)).toEqual({ valid: true });
    });

    it('should accept zero', () => {
      expect(service.validate(def, 0)).toEqual({ valid: true });
    });

    it('should reject a string', () => {
      const result = service.validate(def, '42');
      expect(result.valid).toBe(false);
    });
  });

  describe('BOOLEAN', () => {
    const def = makeDef('BOOLEAN');

    it('should accept true', () => {
      expect(service.validate(def, true)).toEqual({ valid: true });
    });

    it('should accept false', () => {
      expect(service.validate(def, false)).toEqual({ valid: true });
    });

    it('should reject a string', () => {
      const result = service.validate(def, 'true');
      expect(result.valid).toBe(false);
    });
  });

  describe('SELECT', () => {
    const def = makeDef('SELECT', [
      { label: 'Red', value: 'red' },
      { label: 'Blue', value: 'blue' },
    ]);

    it('should accept a valid option', () => {
      expect(service.validate(def, 'red')).toEqual({ valid: true });
    });

    it('should reject an invalid option', () => {
      const result = service.validate(def, 'green');
      expect(result.valid).toBe(false);
      expect(result.error).toContain('green');
    });

    it('should reject a non-string value', () => {
      const result = service.validate(def, 123);
      expect(result.valid).toBe(false);
    });
  });

  describe('MULTI_SELECT', () => {
    const def = makeDef('MULTI_SELECT', [
      { label: 'Red', value: 'red' },
      { label: 'Blue', value: 'blue' },
    ]);

    it('should accept an array of valid options', () => {
      expect(service.validate(def, ['red', 'blue'])).toEqual({ valid: true });
    });

    it('should accept an empty array', () => {
      expect(service.validate(def, [])).toEqual({ valid: true });
    });

    it('should reject if not an array', () => {
      const result = service.validate(def, 'red');
      expect(result.valid).toBe(false);
    });

    it('should reject if array contains invalid option', () => {
      const result = service.validate(def, ['red', 'green']);
      expect(result.valid).toBe(false);
    });

    it('should reject if array contains non-string', () => {
      const result = service.validate(def, [123]);
      expect(result.valid).toBe(false);
    });
  });

  describe('DATE', () => {
    const def = makeDef('DATE');

    it('should accept ISO 8601 date string', () => {
      expect(service.validate(def, '2024-01-15')).toEqual({ valid: true });
    });

    it('should accept ISO 8601 datetime string', () => {
      expect(service.validate(def, '2024-01-15T10:30:00Z')).toEqual({ valid: true });
    });

    it('should reject invalid date format', () => {
      const result = service.validate(def, 'not-a-date');
      expect(result.valid).toBe(false);
    });

    it('should reject non-string', () => {
      const result = service.validate(def, 12345);
      expect(result.valid).toBe(false);
    });
  });

  describe('COLOR', () => {
    const def = makeDef('COLOR');

    it('should accept valid hex color', () => {
      expect(service.validate(def, '#FF0000')).toEqual({ valid: true });
    });

    it('should accept lowercase hex color', () => {
      expect(service.validate(def, '#ff0000')).toEqual({ valid: true });
    });

    it('should reject short hex format', () => {
      const result = service.validate(def, '#F00');
      expect(result.valid).toBe(false);
    });

    it('should reject invalid hex color', () => {
      const result = service.validate(def, '#GGGGGG');
      expect(result.valid).toBe(false);
    });

    it('should reject non-string', () => {
      const result = service.validate(def, 0xff0000);
      expect(result.valid).toBe(false);
    });
  });
});
