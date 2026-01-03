import { describe, it, expect } from 'vitest';
import { ZodError, z } from 'zod';
import { formatZodError, checkUnresolvedTemplateVars } from './validation.js';

describe('formatZodError', () => {
  const testSchema = z.object({
    name: z.string().min(1, 'Name is required'),
    email: z.string().email('Invalid email'),
    age: z.number().min(0, 'Age must be positive'),
  });

  it('formats a single field error', () => {
    const result = testSchema.safeParse({ name: '', email: 'test@test.com', age: 25 });
    if (!result.success) {
      const formatted = formatZodError(result.error);
      expect(formatted.code).toBe('VALIDATION_ERROR');
      expect(formatted.details).toHaveLength(1);
      expect(formatted.details[0].field).toBe('name');
    }
  });

  it('formats multiple field errors', () => {
    const result = testSchema.safeParse({ name: '', email: 'invalid', age: -1 });
    if (!result.success) {
      const formatted = formatZodError(result.error);
      expect(formatted.code).toBe('VALIDATION_ERROR');
      expect(formatted.details.length).toBeGreaterThan(1);
    }
  });

  it('creates appropriate message for single error', () => {
    const result = testSchema.safeParse({ name: '', email: 'test@test.com', age: 25 });
    if (!result.success) {
      const formatted = formatZodError(result.error);
      expect(formatted.message).toContain('name');
    }
  });

  it('creates appropriate message for multiple errors', () => {
    const result = testSchema.safeParse({ name: '', email: 'invalid', age: -1 });
    if (!result.success) {
      const formatted = formatZodError(result.error);
      expect(formatted.message).toContain('fields');
    }
  });

  it('includes received value in error details when issue has received property', () => {
    const enumSchema = z.enum(['a', 'b', 'c']);
    const result = enumSchema.safeParse('invalid');
    if (!result.success) {
      const formatted = formatZodError(result.error);
      if ('received' in result.error.issues[0]) {
        expect(formatted.details[0].received).toBeDefined();
      }
    }
  });

  it('handles issues without received property gracefully', () => {
    const result = testSchema.safeParse({ name: '', email: 'test@test.com', age: 25 });
    if (!result.success) {
      const formatted = formatZodError(result.error);
      expect(formatted.details).toBeDefined();
      expect(formatted.code).toBe('VALIDATION_ERROR');
    }
  });

  it('uses body as field name when path is empty', () => {
    const stringSchema = z.string();
    const result = stringSchema.safeParse(123);
    if (!result.success) {
      const formatted = formatZodError(result.error);
      expect(formatted.details[0].field).toBe('body');
    }
  });
});

describe('checkUnresolvedTemplateVars', () => {
  it('returns null for valid object without template vars', () => {
    const result = checkUnresolvedTemplateVars({
      name: 'Test',
      value: 123,
    });
    expect(result).toBeNull();
  });

  it('returns null for null input', () => {
    expect(checkUnresolvedTemplateVars(null)).toBeNull();
  });

  it('returns null for non-object input', () => {
    expect(checkUnresolvedTemplateVars('string')).toBeNull();
  });

  it('detects unresolved template variable', () => {
    const result = checkUnresolvedTemplateVars({
      tenantId: '{{tenantId}}',
    });
    expect(result).not.toBeNull();
    expect(result?.code).toBe('VALIDATION_ERROR');
    expect(result?.details[0].field).toBe('tenantId');
  });

  it('detects multiple unresolved variables', () => {
    const result = checkUnresolvedTemplateVars({
      tenantId: '{{tenantId}}',
      articleId: '{{articleId}}',
    });
    expect(result).not.toBeNull();
    expect(result?.details).toHaveLength(2);
  });

  it('detects template variables in nested objects', () => {
    const result = checkUnresolvedTemplateVars({
      outer: {
        inner: '{{nestedVar}}',
      },
    });
    expect(result).not.toBeNull();
    expect(result?.details[0].field).toBe('outer.inner');
  });

  it('detects template variables in arrays', () => {
    const result = checkUnresolvedTemplateVars({
      items: ['valid', '{{invalidItem}}', 'also-valid'],
    });
    expect(result).not.toBeNull();
    expect(result?.details[0].field).toBe('items[1]');
  });

  it('detects template variables in nested arrays', () => {
    const result = checkUnresolvedTemplateVars({
      items: [{ id: '{{itemId}}' }],
    });
    expect(result).not.toBeNull();
    expect(result?.details[0].field).toContain('items');
  });

  it('includes hint about running prerequisite requests', () => {
    const result = checkUnresolvedTemplateVars({
      tenantId: '{{tenantId}}',
    });
    expect(result).not.toBeNull();
    expect(result?.details[0].hint).toContain('Run');
  });

  it('message includes affected field names', () => {
    const result = checkUnresolvedTemplateVars({
      tenantId: '{{tenantId}}',
    });
    expect(result).not.toBeNull();
    expect(result?.message).toContain('tenantId');
  });
});
