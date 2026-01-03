import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockFindMany = vi.fn();
const mockFindFirst = vi.fn();
const mockInsert = vi.fn();
const mockDelete = vi.fn();
const mockValues = vi.fn();
const mockReturning = vi.fn();
const mockWhere = vi.fn();

vi.mock('../db/index.js', () => ({
  db: {
    query: {
      tenants: {
        findMany: (...args: unknown[]) => mockFindMany(...args),
        findFirst: (...args: unknown[]) => mockFindFirst(...args),
      },
    },
    insert: () => ({ values: mockValues }),
    delete: () => ({ where: mockWhere }),
  },
  tenants: { id: 'id', name: 'name' },
}));

mockValues.mockReturnValue({ returning: mockReturning });
mockWhere.mockReturnValue({ returning: mockReturning });

import { TenantService } from './tenantService.js';

describe('TenantService', () => {
  let service: TenantService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new TenantService();
    mockValues.mockReturnValue({ returning: mockReturning });
    mockWhere.mockReturnValue({ returning: mockReturning });
  });

  describe('list', () => {
    it('returns all tenants sorted by name', async () => {
      const mockTenants = [
        { id: '1', name: 'Alpha Corp', primaryLocale: 'en-US', createdAt: '2024-01-01', updatedAt: '2024-01-01' },
        { id: '2', name: 'Beta Inc', primaryLocale: 'es-ES', createdAt: '2024-01-02', updatedAt: '2024-01-02' },
      ];
      mockFindMany.mockResolvedValue(mockTenants);

      const result = await service.list();

      expect(result).toHaveLength(2);
      expect(result[0].name).toBe('Alpha Corp');
      expect(result[1].name).toBe('Beta Inc');
    });

    it('returns empty array when no tenants exist', async () => {
      mockFindMany.mockResolvedValue([]);

      const result = await service.list();

      expect(result).toEqual([]);
    });
  });

  describe('getById', () => {
    it('returns tenant when found', async () => {
      const mockTenant = {
        id: '1',
        name: 'Test Corp',
        primaryLocale: 'en-US',
        createdAt: '2024-01-01',
        updatedAt: '2024-01-01',
      };
      mockFindFirst.mockResolvedValue(mockTenant);

      const result = await service.getById('1');

      expect(result).not.toBeNull();
      expect(result?.name).toBe('Test Corp');
    });

    it('returns null when tenant not found', async () => {
      mockFindFirst.mockResolvedValue(undefined);

      const result = await service.getById('nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('creates tenant with provided data', async () => {
      const newTenant = {
        id: '1',
        name: 'New Corp',
        primaryLocale: 'fr-FR',
        createdAt: '2024-01-01',
        updatedAt: '2024-01-01',
      };
      mockReturning.mockResolvedValue([newTenant]);

      const result = await service.create({ name: 'New Corp', primaryLocale: 'fr-FR' });

      expect(result.name).toBe('New Corp');
      expect(result.primaryLocale).toBe('fr-FR');
    });
  });

  describe('delete', () => {
    it('returns true when tenant is deleted', async () => {
      mockReturning.mockResolvedValue([{ id: '1' }]);

      const result = await service.delete('1');

      expect(result).toBe(true);
    });

    it('returns false when tenant not found', async () => {
      mockReturning.mockResolvedValue([]);

      const result = await service.delete('nonexistent');

      expect(result).toBe(false);
    });
  });
});
