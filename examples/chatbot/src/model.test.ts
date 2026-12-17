import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { SimpleResponseSchema } from './model.js';

describe('SimpleResponseSchema', () => {
  it('produces a strict JSON Schema for structured model output', () => {
    expect(z.toJSONSchema(SimpleResponseSchema)).toMatchObject({
      type: 'object',
      properties: { answer: { type: 'string' } },
      required: ['answer'],
      additionalProperties: false,
    });
  });

  it('validates model output at runtime', () => {
    expect(SimpleResponseSchema.parse({ answer: 'hello' })).toEqual({ answer: 'hello' });
    expect(() => SimpleResponseSchema.parse({ answer: 42 })).toThrow();
    expect(() => SimpleResponseSchema.parse({ answer: 'hello', extra: true })).toThrow();
  });
});