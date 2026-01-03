import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';

const mockList = vi.fn();
const mockGetById = vi.fn();
const mockCreate = vi.fn();
const mockUpdate = vi.fn();
const mockDelete = vi.fn();
const mockGetDuplicateWarnings = vi.fn();

vi.mock('../services/articleService.js', () => ({
  articleService: {
    list: (query: unknown) => mockList(query),
    getById: (id: string) => mockGetById(id),
    create: (data: unknown) => mockCreate(data),
    update: (id: string, data: unknown) => mockUpdate(id, data),
    delete: (id: string) => mockDelete(id),
    getDuplicateWarnings: (tenantId: string) => mockGetDuplicateWarnings(tenantId),
  },
}));

import { articleRoutes } from './articles.js';

describe('articleRoutes', () => {
  let fastify: FastifyInstance;

  const mockArticle = {
    id: 'article-1',
    tenantId: 'tenant-1',
    title: 'Test Article',
    body: 'Test content',
    publishedYear: 2024,
    needsReview: false,
    aliases: ['Alias 1'],
    topics: [{ id: 'topic-1', name: 'AI' }],
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    fastify = Fastify();
    await fastify.register(articleRoutes);
  });

  afterEach(async () => {
    await fastify.close();
  });

  describe('GET /articles', () => {
    it('returns list of articles with pagination', async () => {
      mockList.mockResolvedValue({ articles: [mockArticle], total: 1 });

      const response = await fastify.inject({
        method: 'GET',
        url: '/articles',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(1);
      expect(body.pagination.total).toBe(1);
    });

    it('accepts query parameters', async () => {
      mockList.mockResolvedValue({ articles: [], total: 0 });

      await fastify.inject({
        method: 'GET',
        url: '/articles?tenantId=550e8400-e29b-41d4-a716-446655440000&limit=10&offset=5',
      });

      expect(mockList).toHaveBeenCalledWith(expect.objectContaining({
        tenantId: '550e8400-e29b-41d4-a716-446655440000',
        limit: 10,
        offset: 5,
      }));
    });

    it('returns 400 for invalid tenantId format', async () => {
      const response = await fastify.inject({
        method: 'GET',
        url: '/articles?tenantId=invalid-uuid',
      });

      expect(response.statusCode).toBe(400);
    });

    it('applies default pagination values', async () => {
      mockList.mockResolvedValue({ articles: [], total: 0 });

      await fastify.inject({
        method: 'GET',
        url: '/articles',
      });

      expect(mockList).toHaveBeenCalledWith(expect.objectContaining({
        limit: 20,
        offset: 0,
      }));
    });
  });

  describe('GET /articles/:id', () => {
    it('returns article when found', async () => {
      mockGetById.mockResolvedValue(mockArticle);

      const response = await fastify.inject({
        method: 'GET',
        url: '/articles/article-1',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.title).toBe('Test Article');
    });

    it('returns 404 when article not found', async () => {
      mockGetById.mockResolvedValue(null);

      const response = await fastify.inject({
        method: 'GET',
        url: '/articles/nonexistent',
      });

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('POST /articles', () => {
    const validPayload = {
      tenantId: '550e8400-e29b-41d4-a716-446655440000',
      title: 'New Article',
      body: 'Article content',
      publishedYear: 2024,
    };

    it('creates article with valid data', async () => {
      mockCreate.mockResolvedValue(mockArticle);

      const response = await fastify.inject({
        method: 'POST',
        url: '/articles',
        payload: validPayload,
      });

      expect(response.statusCode).toBe(201);
    });

    it('creates article with aliases and topics', async () => {
      mockCreate.mockResolvedValue(mockArticle);

      await fastify.inject({
        method: 'POST',
        url: '/articles',
        payload: {
          ...validPayload,
          aliases: ['Alias 1', 'Alias 2'],
          topicIds: ['550e8400-e29b-41d4-a716-446655440001'],
        },
      });

      expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({
        aliases: ['Alias 1', 'Alias 2'],
        topicIds: ['550e8400-e29b-41d4-a716-446655440001'],
      }));
    });

    it('returns 400 for missing required fields', async () => {
      const response = await fastify.inject({
        method: 'POST',
        url: '/articles',
        payload: { title: 'Only Title' },
      });

      expect(response.statusCode).toBe(400);
    });

    it('returns 400 for invalid tenantId', async () => {
      const response = await fastify.inject({
        method: 'POST',
        url: '/articles',
        payload: { ...validPayload, tenantId: 'invalid' },
      });

      expect(response.statusCode).toBe(400);
    });

    it('returns 400 for invalid publishedYear', async () => {
      const response = await fastify.inject({
        method: 'POST',
        url: '/articles',
        payload: { ...validPayload, publishedYear: 1800 },
      });

      expect(response.statusCode).toBe(400);
    });

    it('detects unresolved template variables', async () => {
      const response = await fastify.inject({
        method: 'POST',
        url: '/articles',
        payload: { ...validPayload, tenantId: '{{tenantId}}' },
      });

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.message).toContain('template variables');
    });
  });

  describe('PUT /articles/:id', () => {
    it('updates article with valid data', async () => {
      mockUpdate.mockResolvedValue({ ...mockArticle, title: 'Updated Title' });

      const response = await fastify.inject({
        method: 'PUT',
        url: '/articles/article-1',
        payload: { title: 'Updated Title' },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.title).toBe('Updated Title');
    });

    it('returns 404 when article not found', async () => {
      mockUpdate.mockResolvedValue(null);

      const response = await fastify.inject({
        method: 'PUT',
        url: '/articles/nonexistent',
        payload: { title: 'Updated' },
      });

      expect(response.statusCode).toBe(404);
    });

    it('updates needsReview flag', async () => {
      mockUpdate.mockResolvedValue({ ...mockArticle, needsReview: true });

      await fastify.inject({
        method: 'PUT',
        url: '/articles/article-1',
        payload: { needsReview: true },
      });

      expect(mockUpdate).toHaveBeenCalledWith('article-1', expect.objectContaining({ needsReview: true }));
    });

    it('returns 400 for empty title', async () => {
      const response = await fastify.inject({
        method: 'PUT',
        url: '/articles/article-1',
        payload: { title: '' },
      });

      expect(response.statusCode).toBe(400);
    });

    it('detects unresolved template variables', async () => {
      const response = await fastify.inject({
        method: 'PUT',
        url: '/articles/article-1',
        payload: { title: '{{articleTitle}}' },
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('DELETE /articles/:id', () => {
    it('returns 204 when article is deleted', async () => {
      mockDelete.mockResolvedValue(true);

      const response = await fastify.inject({
        method: 'DELETE',
        url: '/articles/article-1',
      });

      expect(response.statusCode).toBe(204);
    });

    it('returns 404 when article not found', async () => {
      mockDelete.mockResolvedValue(false);

      const response = await fastify.inject({
        method: 'DELETE',
        url: '/articles/nonexistent',
      });

      expect(response.statusCode).toBe(404);
    });
  });

  describe('GET /tenants/:tenantId/duplicates', () => {
    it('returns duplicate warnings for tenant', async () => {
      const warnings = [
        {
          id: 'warning-1',
          newArticleId: 'article-1',
          existingArticleId: 'article-2',
          matchType: 'title',
          matchedValue: 'Duplicate Title',
          resolved: false,
          createdAt: '2024-01-01',
        },
      ];
      mockGetDuplicateWarnings.mockResolvedValue(warnings);

      const response = await fastify.inject({
        method: 'GET',
        url: '/tenants/tenant-1/duplicates',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(1);
    });

    it('returns empty array when no warnings', async () => {
      mockGetDuplicateWarnings.mockResolvedValue([]);

      const response = await fastify.inject({
        method: 'GET',
        url: '/tenants/tenant-1/duplicates',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toEqual([]);
    });
  });
});
