import { describe, it, expect } from 'vitest';
import {
  CreateTenantSchema,
  CreateArticleSchema,
  UpdateArticleSchema,
  ListArticlesQuerySchema,
  CreateTopicSchema,
} from './index.js';

describe('CreateTenantSchema', () => {
  it('validates a valid tenant', () => {
    const result = CreateTenantSchema.safeParse({
      name: 'Test Tenant',
      primaryLocale: 'en-US',
    });
    expect(result.success).toBe(true);
  });

  it('uses default locale when not provided', () => {
    const result = CreateTenantSchema.safeParse({ name: 'Test Tenant' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.primaryLocale).toBe('en-US');
    }
  });

  it('rejects empty name', () => {
    const result = CreateTenantSchema.safeParse({ name: '' });
    expect(result.success).toBe(false);
  });
});

describe('CreateArticleSchema', () => {
  const validArticle = {
    tenantId: '550e8400-e29b-41d4-a716-446655440000',
    title: 'Test Article',
    body: 'Article content',
    publishedYear: 2024,
  };

  it('validates a valid article', () => {
    const result = CreateArticleSchema.safeParse(validArticle);
    expect(result.success).toBe(true);
  });

  it('uses empty arrays as defaults for aliases and topicIds', () => {
    const result = CreateArticleSchema.safeParse(validArticle);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.aliases).toEqual([]);
      expect(result.data.topicIds).toEqual([]);
    }
  });

  it('accepts valid aliases and topicIds', () => {
    const result = CreateArticleSchema.safeParse({
      ...validArticle,
      aliases: ['Alias 1', 'Alias 2'],
      topicIds: ['550e8400-e29b-41d4-a716-446655440001'],
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid tenantId', () => {
    const result = CreateArticleSchema.safeParse({
      ...validArticle,
      tenantId: 'not-a-uuid',
    });
    expect(result.success).toBe(false);
  });

  it('rejects empty title', () => {
    const result = CreateArticleSchema.safeParse({
      ...validArticle,
      title: '',
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid publishedYear', () => {
    expect(CreateArticleSchema.safeParse({ ...validArticle, publishedYear: 1800 }).success).toBe(false);
    expect(CreateArticleSchema.safeParse({ ...validArticle, publishedYear: 2200 }).success).toBe(false);
  });

  it('accepts valid publishedYear boundaries', () => {
    expect(CreateArticleSchema.safeParse({ ...validArticle, publishedYear: 1900 }).success).toBe(true);
    expect(CreateArticleSchema.safeParse({ ...validArticle, publishedYear: 2100 }).success).toBe(true);
  });

  it('rejects invalid topicId format', () => {
    const result = CreateArticleSchema.safeParse({
      ...validArticle,
      topicIds: ['not-a-uuid'],
    });
    expect(result.success).toBe(false);
  });
});

describe('UpdateArticleSchema', () => {
  it('validates partial updates', () => {
    expect(UpdateArticleSchema.safeParse({ title: 'New Title' }).success).toBe(true);
    expect(UpdateArticleSchema.safeParse({ body: 'New Body' }).success).toBe(true);
    expect(UpdateArticleSchema.safeParse({ needsReview: true }).success).toBe(true);
  });

  it('validates empty object', () => {
    const result = UpdateArticleSchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it('rejects empty title when provided', () => {
    const result = UpdateArticleSchema.safeParse({ title: '' });
    expect(result.success).toBe(false);
  });
});

describe('ListArticlesQuerySchema', () => {
  it('uses default pagination values', () => {
    const result = ListArticlesQuerySchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.limit).toBe(20);
      expect(result.data.offset).toBe(0);
    }
  });

  it('coerces string numbers to integers', () => {
    const result = ListArticlesQuerySchema.safeParse({
      limit: '50',
      offset: '10',
      publishedYear: '2024',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.limit).toBe(50);
      expect(result.data.offset).toBe(10);
      expect(result.data.publishedYear).toBe(2024);
    }
  });

  it('validates limit boundaries', () => {
    expect(ListArticlesQuerySchema.safeParse({ limit: 0 }).success).toBe(false);
    expect(ListArticlesQuerySchema.safeParse({ limit: 101 }).success).toBe(false);
    expect(ListArticlesQuerySchema.safeParse({ limit: 1 }).success).toBe(true);
    expect(ListArticlesQuerySchema.safeParse({ limit: 100 }).success).toBe(true);
  });

  it('validates offset minimum', () => {
    expect(ListArticlesQuerySchema.safeParse({ offset: -1 }).success).toBe(false);
    expect(ListArticlesQuerySchema.safeParse({ offset: 0 }).success).toBe(true);
  });

  it('validates UUID formats', () => {
    const validUuid = '550e8400-e29b-41d4-a716-446655440000';
    expect(ListArticlesQuerySchema.safeParse({ tenantId: validUuid }).success).toBe(true);
    expect(ListArticlesQuerySchema.safeParse({ topicId: validUuid }).success).toBe(true);
    expect(ListArticlesQuerySchema.safeParse({ tenantId: 'invalid' }).success).toBe(false);
  });
});

describe('CreateTopicSchema', () => {
  it('validates a valid topic', () => {
    const result = CreateTopicSchema.safeParse({ name: 'Test Topic' });
    expect(result.success).toBe(true);
  });

  it('rejects empty name', () => {
    const result = CreateTopicSchema.safeParse({ name: '' });
    expect(result.success).toBe(false);
  });
});
