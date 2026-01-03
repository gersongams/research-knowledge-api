import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';

const mockList = vi.fn();
const mockGetById = vi.fn();
const mockCreate = vi.fn();
const mockDelete = vi.fn();

vi.mock('../services/tenantService.js', () => ({
  tenantService: {
    list: () => mockList(),
    getById: (id: string) => mockGetById(id),
    create: (data: unknown) => mockCreate(data),
    delete: (id: string) => mockDelete(id),
  },
}));

import { tenantRoutes } from './tenants.js';

describe('tenantRoutes', () => {
  let fastify: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    fastify = Fastify();
    await fastify.register(tenantRoutes);
  });

  afterEach(async () => {
    await fastify.close();
  });

  describe('GET /tenants', () => {
    it('returns list of tenants', async () => {
      const tenants = [
        { id: '1', name: 'Tenant 1', primaryLocale: 'en-US', createdAt: '2024-01-01', updatedAt: '2024-01-01' },
        { id: '2', name: 'Tenant 2', primaryLocale: 'es-ES', createdAt: '2024-01-02', updatedAt: '2024-01-02' },
      ];
      mockList.mockResolvedValue(tenants);

      const response = await fastify.inject({
        method: 'GET',
        url: '/tenants',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toHaveLength(2);
    });

    it('returns empty array when no tenants', async () => {
      mockList.mockResolvedValue([]);

      const response = await fastify.inject({
        method: 'GET',
        url: '/tenants',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.data).toEqual([]);
    });
  });

  describe('GET /tenants/:id', () => {
    it('returns tenant when found', async () => {
      const tenant = { id: '1', name: 'Test Tenant', primaryLocale: 'en-US', createdAt: '2024-01-01', updatedAt: '2024-01-01' };
      mockGetById.mockResolvedValue(tenant);

      const response = await fastify.inject({
        method: 'GET',
        url: '/tenants/1',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.name).toBe('Test Tenant');
    });

    it('returns 404 when tenant not found', async () => {
      mockGetById.mockResolvedValue(null);

      const response = await fastify.inject({
        method: 'GET',
        url: '/tenants/nonexistent',
      });

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('POST /tenants', () => {
    it('creates tenant with valid data', async () => {
      const newTenant = { id: '1', name: 'New Tenant', primaryLocale: 'fr-FR', createdAt: '2024-01-01', updatedAt: '2024-01-01' };
      mockCreate.mockResolvedValue(newTenant);

      const response = await fastify.inject({
        method: 'POST',
        url: '/tenants',
        payload: { name: 'New Tenant', primaryLocale: 'fr-FR' },
      });

      expect(response.statusCode).toBe(201);
      const body = JSON.parse(response.body);
      expect(body.name).toBe('New Tenant');
    });

    it('returns 400 for empty name', async () => {
      const response = await fastify.inject({
        method: 'POST',
        url: '/tenants',
        payload: { name: '' },
      });

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('uses default locale when not provided', async () => {
      const newTenant = { id: '1', name: 'New Tenant', primaryLocale: 'en-US', createdAt: '2024-01-01', updatedAt: '2024-01-01' };
      mockCreate.mockResolvedValue(newTenant);

      const response = await fastify.inject({
        method: 'POST',
        url: '/tenants',
        payload: { name: 'New Tenant' },
      });

      expect(response.statusCode).toBe(201);
      expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ primaryLocale: 'en-US' }));
    });
  });

  describe('DELETE /tenants/:id', () => {
    it('returns 204 when tenant is deleted', async () => {
      mockDelete.mockResolvedValue(true);

      const response = await fastify.inject({
        method: 'DELETE',
        url: '/tenants/1',
      });

      expect(response.statusCode).toBe(204);
    });

    it('returns 404 when tenant not found', async () => {
      mockDelete.mockResolvedValue(false);

      const response = await fastify.inject({
        method: 'DELETE',
        url: '/tenants/nonexistent',
      });

      expect(response.statusCode).toBe(404);
      const body = JSON.parse(response.body);
      expect(body.error.code).toBe('NOT_FOUND');
    });
  });
});
