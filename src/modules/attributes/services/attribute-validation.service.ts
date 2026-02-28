import { Injectable } from '@nestjs/common';
import type { AttributeDefinition, AttributeOption } from '@prisma/client';

export interface AttributeValidationResult {
  readonly valid: boolean;
  readonly error?: string;
}

type DefinitionWithOptions = AttributeDefinition & {
  readonly options: readonly AttributeOption[];
};

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?)?$/;

@Injectable()
export class AttributeValidationService {
  validate(definition: DefinitionWithOptions, value: unknown): AttributeValidationResult {
    switch (definition.type) {
      case 'TEXT':
        return this.validateText(value);
      case 'NUMBER':
        return this.validateNumber(value);
      case 'BOOLEAN':
        return this.validateBoolean(value);
      case 'SELECT':
        return this.validateSelect(definition.options, value);
      case 'MULTI_SELECT':
        return this.validateMultiSelect(definition.options, value);
      case 'DATE':
        return this.validateDate(value);
      case 'COLOR':
        return this.validateColor(value);
      default:
        return { valid: false, error: `Unknown attribute type: ${String(definition.type)}` };
    }
  }

  private validateText(value: unknown): AttributeValidationResult {
    if (typeof value !== 'string') {
      return { valid: false, error: 'TEXT attribute must be a string' };
    }
    return { valid: true };
  }

  private validateNumber(value: unknown): AttributeValidationResult {
    if (typeof value !== 'number') {
      return { valid: false, error: 'NUMBER attribute must be a number' };
    }
    return { valid: true };
  }

  private validateBoolean(value: unknown): AttributeValidationResult {
    if (typeof value !== 'boolean') {
      return { valid: false, error: 'BOOLEAN attribute must be a boolean' };
    }
    return { valid: true };
  }

  private validateSelect(
    options: readonly AttributeOption[],
    value: unknown,
  ): AttributeValidationResult {
    if (typeof value !== 'string') {
      return { valid: false, error: 'SELECT attribute must be a string' };
    }
    const validValues = options.map((o) => o.value);
    if (!validValues.includes(value)) {
      return { valid: false, error: `Invalid option "${value}". Valid: ${validValues.join(', ')}` };
    }
    return { valid: true };
  }

  private validateMultiSelect(
    options: readonly AttributeOption[],
    value: unknown,
  ): AttributeValidationResult {
    if (!Array.isArray(value)) {
      return { valid: false, error: 'MULTI_SELECT attribute must be an array' };
    }
    const validValues = options.map((o) => o.value);
    for (const item of value) {
      if (typeof item !== 'string') {
        return { valid: false, error: 'MULTI_SELECT values must be strings' };
      }
      if (!validValues.includes(item)) {
        return {
          valid: false,
          error: `Invalid option "${item}". Valid: ${validValues.join(', ')}`,
        };
      }
    }
    return { valid: true };
  }

  private validateDate(value: unknown): AttributeValidationResult {
    if (typeof value !== 'string') {
      return { valid: false, error: 'DATE attribute must be an ISO 8601 string' };
    }
    if (!ISO_DATE_REGEX.test(value)) {
      return { valid: false, error: 'DATE attribute must be a valid ISO 8601 date string' };
    }
    return { valid: true };
  }

  private validateColor(value: unknown): AttributeValidationResult {
    if (typeof value !== 'string') {
      return { valid: false, error: 'COLOR attribute must be a hex color string (#RRGGBB)' };
    }
    if (!HEX_COLOR_REGEX.test(value)) {
      return { valid: false, error: 'COLOR attribute must be a valid hex color (#RRGGBB)' };
    }
    return { valid: true };
  }
}
