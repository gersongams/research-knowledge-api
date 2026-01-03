import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';

const mockList = vi.fn();
const mockGetById = vi.fn();
const mockCreate = vi.fn();
const mockDelete = vi.fn();

vi.mock('../services/topicService.js', () => ({
  topicService: {
    list: () => mockList(),
    getById: (id: string) => mockGetById(id),
    create: (data: unknown) => mockCreate(data),
    delete: (id: string) => mockDelete(id),
  },
}));

import { topicRoutes } from './topics.js';

describe('topicRoutes', () => {
  let fastify: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    fastify = Fastify();
    await fastify.register(topicRoutes);
  });

  afterEach(async () => {
    await fastify.close();
  });

  describe('GET /topics', () => {
    it('returns list of topics', async () => {
      const topics = [
        { id: '1', name: 'AI', createdAt: '2024-01-01' },
        { id: '2', name: 'Machine Learning', createdAt: '2024-01-02' },
      ];
      mockList.mockResolvedValue(topics);

      const response = await fastify.inject({
        method: 'GET',
        url: '/topics',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(2);
    });

    it('returns empty array when no topics', async () => {
      mockList.mockResolvedValue([]);

      const response = await fastify.inject({
        method: 'GET',
        url: '/topics',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toEqual([]);
    });
  });

  describe('GET /topics/:id', () => {
    it('returns topic when found', async () => {
      const topic = { id: '1', name: 'AI', createdAt: '2024-01-01' };
      mockGetById.mockResolvedValue(topic);

      const response = await fastify.inject({
        method: 'GET',
        url: '/topics/1',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.name).toBe('AI');
    });

    it('returns 404 when topic not found', async () => {
      mockGetById.mockResolvedValue(null);

      const response = await fastify.inject({
        method: 'GET',
        url: '/topics/nonexistent',
      });

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('POST /topics', () => {
    it('creates topic with valid data', async () => {
      const newTopic = { id: '1', name: 'New Topic', createdAt: '2024-01-01' };
      mockCreate.mockResolvedValue(newTopic);

      const response = await fastify.inject({
        method: 'POST',
        url: '/topics',
        payload: { name: 'New Topic' },
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.name).toBe('New Topic');
    });

    it('returns 400 for empty name', async () => {
      const response = await fastify.inject({
        method: 'POST',
        url: '/topics',
        payload: { name: '' },
      });

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 for missing name', async () => {
      const response = await fastify.inject({
        method: 'POST',
        url: '/topics',
        payload: {},
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('DELETE /topics/:id', () => {
    it('returns 204 when topic is deleted', async () => {
      mockDelete.mockResolvedValue(true);

      const response = await fastify.inject({
        method: 'DELETE',
        url: '/topics/1',
      });

      expect(response.statusCode).toBe(204);
    });

    it('returns 404 when topic not found', async () => {
      mockDelete.mockResolvedValue(false);

      const response = await fastify.inject({
        method: 'DELETE',
        url: '/topics/nonexistent',
      });

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('NOT_FOUND');
    });
  });
});
