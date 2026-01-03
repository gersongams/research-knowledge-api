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
      topics: {
        findMany: (...args: unknown[]) => mockFindMany(...args),
        findFirst: (...args: unknown[]) => mockFindFirst(...args),
      },
    },
    insert: () => ({ values: mockValues }),
    delete: () => ({ where: mockWhere }),
  },
  topics: { id: 'id', name: 'name' },
}));

mockValues.mockReturnValue({ returning: mockReturning });
mockWhere.mockReturnValue({ returning: mockReturning });

import { TopicService } from './topicService.js';

describe('TopicService', () => {
  let service: TopicService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new TopicService();
    mockValues.mockReturnValue({ returning: mockReturning });
    mockWhere.mockReturnValue({ returning: mockReturning });
  });

  describe('list', () => {
    it('returns all topics sorted by name', async () => {
      const mockTopics = [
        { id: '1', name: 'AI', createdAt: '2024-01-01' },
        { id: '2', name: 'Machine Learning', createdAt: '2024-01-02' },
      ];
      mockFindMany.mockResolvedValue(mockTopics);

      const result = await service.list();

      expect(result).toHaveLength(2);
      expect(result[0].name).toBe('AI');
      expect(result[1].name).toBe('Machine Learning');
    });

    it('returns empty array when no topics exist', async () => {
      mockFindMany.mockResolvedValue([]);

      const result = await service.list();

      expect(result).toEqual([]);
    });
  });

  describe('getById', () => {
    it('returns topic when found', async () => {
      const mockTopic = { id: '1', name: 'AI', createdAt: '2024-01-01' };
      mockFindFirst.mockResolvedValue(mockTopic);

      const result = await service.getById('1');

      expect(result).not.toBeNull();
      expect(result?.name).toBe('AI');
    });

    it('returns null when topic not found', async () => {
      mockFindFirst.mockResolvedValue(undefined);

      const result = await service.getById('nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('creates topic with provided name', async () => {
      const newTopic = { id: '1', name: 'New Topic', createdAt: '2024-01-01' };
      mockReturning.mockResolvedValue([newTopic]);

      const result = await service.create({ name: 'New Topic' });

      expect(result.name).toBe('New Topic');
    });
  });

  describe('delete', () => {
    it('returns true when topic is deleted', async () => {
      mockReturning.mockResolvedValue([{ id: '1' }]);

      const result = await service.delete('1');

      expect(result).toBe(true);
    });

    it('returns false when topic not found', async () => {
      mockReturning.mockResolvedValue([]);

      const result = await service.delete('nonexistent');

      expect(result).toBe(false);
    });
  });
});
