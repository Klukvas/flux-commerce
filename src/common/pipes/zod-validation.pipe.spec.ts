import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import { ZodValidationPipe } from './zod-validation.pipe';

describe('ZodValidationPipe', () => {
  const schema = z.object({
    name: z.string().min(1),
    age: z.number().int().positive(),
  });

  let pipe: ZodValidationPipe;

  beforeEach(() => {
    pipe = new ZodValidationPipe(schema);
  });

  it('should return parsed data for valid input', () => {
    const input = { name: 'Alice', age: 30 };

    const result = pipe.transform(input);

    expect(result).toEqual({ name: 'Alice', age: 30 });
  });

  it('should strip unknown fields via schema parse', () => {
    const strictSchema = z.object({ name: z.string() }).strict();
    const strictPipe = new ZodValidationPipe(strictSchema);

    expect(() => strictPipe.transform({ name: 'Alice', extra: true })).toThrow(
      BadRequestException,
    );
  });

  it('should throw BadRequestException for invalid input', () => {
    const input = { name: '', age: -5 };

    expect(() => pipe.transform(input)).toThrow(BadRequestException);
  });

  it('should include field-level error details', () => {
    const input = { name: '', age: -5 };

    try {
      pipe.transform(input);
      fail('Expected BadRequestException');
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      const response = (error as BadRequestException).getResponse() as Record<string, unknown>;
      expect(response).toHaveProperty('message', 'Validation failed');
      expect(response).toHaveProperty('errors');
      expect(Array.isArray(response['errors'])).toBe(true);
    }
  });

  it('should include the field path in error details', () => {
    const input = { name: 'Valid', age: 'not-a-number' };

    try {
      pipe.transform(input);
      fail('Expected BadRequestException');
    } catch (error) {
      const response = (error as BadRequestException).getResponse() as Record<string, unknown>;
      const errors = response['errors'] as Array<{ field: string; message: string }>;
      expect(errors.some((e) => e.field === 'age')).toBe(true);
    }
  });

  it('should handle completely wrong type', () => {
    expect(() => pipe.transform('not-an-object')).toThrow(BadRequestException);
  });

  it('should handle null input', () => {
    expect(() => pipe.transform(null)).toThrow(BadRequestException);
  });
});
