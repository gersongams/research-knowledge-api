import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockArticlesFindMany = vi.fn();
const mockArticlesFindFirst = vi.fn();
const mockDuplicateWarningsFindMany = vi.fn();
const mockInsert = vi.fn();
const mockDelete = vi.fn();
const mockUpdate = vi.fn();
const mockValues = vi.fn();
const mockReturning = vi.fn();
const mockWhere = vi.fn();
const mockSet = vi.fn();
const mockSelect = vi.fn();
const mockFrom = vi.fn();
const mockEventBusEmit = vi.fn();

vi.mock('../db/index.js', () => ({
  db: {
    query: {
      articles: {
        findMany: (...args: unknown[]) => mockArticlesFindMany(...args),
        findFirst: (...args: unknown[]) => mockArticlesFindFirst(...args),
      },
      duplicateWarnings: {
        findMany: (...args: unknown[]) => mockDuplicateWarningsFindMany(...args),
      },
    },
    insert: () => ({ values: mockValues }),
    delete: () => ({ where: mockWhere }),
    update: () => ({ set: mockSet }),
    select: () => ({ from: mockFrom }),
  },
  articles: { id: 'id', tenantId: 'tenant_id', title: 'title' },
  aliases: { articleId: 'article_id' },
  topics: { id: 'id' },
  articleTopics: { articleId: 'article_id' },
  duplicateWarnings: { newArticleId: 'new_article_id' },
  Article: {},
}));

vi.mock('../events/eventBus.js', () => ({
  eventBus: {
    emit: (...args: unknown[]) => mockEventBusEmit(...args),
  },
}));

mockValues.mockReturnValue({ returning: mockReturning });
mockWhere.mockReturnValue({ returning: mockReturning });
mockSet.mockReturnValue({ where: mockWhere });
mockFrom.mockReturnValue({ where: mockWhere });

import { ArticleService } from './articleService.js';

describe('ArticleService', () => {
  let service: ArticleService;

  const mockArticle = {
    id: 'article-1',
    tenantId: 'tenant-1',
    title: 'Test Article',
    body: 'Test body content',
    publishedYear: 2024,
    needsReview: false,
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
    aliases: [{ alias: 'Test Alias' }],
    articleTopics: [{ topicId: 'topic-1', topic: { id: 'topic-1', name: 'AI' } }],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ArticleService();
    mockValues.mockReturnValue({ returning: mockReturning });
    mockWhere.mockReturnValue({ returning: mockReturning });
    mockSet.mockReturnValue({ where: mockWhere });
    mockFrom.mockReturnValue({ where: mockWhere });
  });

  describe('list', () => {
    it('returns articles with pagination info', async () => {
      mockFrom.mockReturnValue({
        where: vi.fn().mockResolvedValue([{ count: 1 }]),
      });
      mockArticlesFindMany.mockResolvedValue([mockArticle]);

      const result = await service.list({ limit: 20, offset: 0 });

      expect(result.articles).toHaveLength(1);
      expect(result.articles[0].title).toBe('Test Article');
      expect(result.articles[0].aliases).toEqual(['Test Alias']);
      expect(result.articles[0].topics).toEqual([{ id: 'topic-1', name: 'AI' }]);
    });

    it('returns empty array when no articles exist', async () => {
      mockFrom.mockReturnValue({
        where: vi.fn().mockResolvedValue([{ count: 0 }]),
      });
      mockArticlesFindMany.mockResolvedValue([]);

      const result = await service.list({ limit: 20, offset: 0 });

      expect(result.articles).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('filters by topicId', async () => {
      mockFrom.mockReturnValue({
        where: vi.fn().mockResolvedValue([{ count: 2 }]),
      });
      const articleWithTopic = { ...mockArticle };
      const articleWithoutTopic = {
        ...mockArticle,
        id: 'article-2',
        articleTopics: [{ topicId: 'topic-2', topic: { id: 'topic-2', name: 'Other' } }],
      };
      mockArticlesFindMany.mockResolvedValue([articleWithTopic, articleWithoutTopic]);

      const result = await service.list({ limit: 20, offset: 0, topicId: 'topic-1' });

      expect(result.articles).toHaveLength(1);
      expect(result.articles[0].id).toBe('article-1');
    });
  });

  describe('getById', () => {
    it('returns article when found', async () => {
      mockArticlesFindFirst.mockResolvedValue(mockArticle);

      const result = await service.getById('article-1');

      expect(result).not.toBeNull();
      expect(result?.title).toBe('Test Article');
      expect(result?.aliases).toEqual(['Test Alias']);
    });

    it('returns null when article not found', async () => {
      mockArticlesFindFirst.mockResolvedValue(undefined);

      const result = await service.getById('nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('creates article and returns it', async () => {
      mockArticlesFindMany.mockResolvedValue([]);
      mockReturning.mockResolvedValue([{
        id: 'new-article',
        tenantId: 'tenant-1',
        title: 'New Article',
        body: 'Content',
        publishedYear: 2024,
        needsReview: false,
        createdAt: '2024-01-01',
        updatedAt: '2024-01-01',
      }]);
      mockArticlesFindFirst.mockResolvedValue({
        ...mockArticle,
        id: 'new-article',
        title: 'New Article',
        aliases: [],
        articleTopics: [],
      });

      const result = await service.create({
        tenantId: 'tenant-1',
        title: 'New Article',
        body: 'Content',
        publishedYear: 2024,
        aliases: [],
        topicIds: [],
      });

      expect(result.title).toBe('New Article');
    });

    it('emits duplicate warning when title matches existing article', async () => {
      const existingArticle = {
        ...mockArticle,
        title: 'Duplicate Title',
        aliases: [],
      };
      mockArticlesFindMany.mockResolvedValue([existingArticle]);
      mockReturning.mockResolvedValue([{
        id: 'new-article',
        tenantId: 'tenant-1',
        title: 'Duplicate Title',
        body: 'Content',
        publishedYear: 2024,
      }]);
      mockArticlesFindFirst.mockResolvedValue({
        ...mockArticle,
        id: 'new-article',
        title: 'Duplicate Title',
        aliases: [],
        articleTopics: [],
      });

      await service.create({
        tenantId: 'tenant-1',
        title: 'Duplicate Title',
        body: 'Content',
        publishedYear: 2024,
        aliases: [],
        topicIds: [],
      });

      expect(mockEventBusEmit).toHaveBeenCalledWith(
        'duplicate_article_warning',
        expect.objectContaining({
          matchType: 'title',
          matchedValue: 'Duplicate Title',
        })
      );
    });

    it('creates aliases when provided', async () => {
      mockArticlesFindMany.mockResolvedValue([]);
      mockReturning.mockResolvedValue([{
        id: 'new-article',
        tenantId: 'tenant-1',
        title: 'Article With Aliases',
        body: 'Content',
        publishedYear: 2024,
      }]);
      mockArticlesFindFirst.mockResolvedValue({
        ...mockArticle,
        id: 'new-article',
        aliases: [{ alias: 'Alias 1' }, { alias: 'Alias 2' }],
        articleTopics: [],
      });

      const result = await service.create({
        tenantId: 'tenant-1',
        title: 'Article With Aliases',
        body: 'Content',
        publishedYear: 2024,
        aliases: ['Alias 1', 'Alias 2'],
        topicIds: [],
      });

      expect(result.aliases).toEqual(['Alias 1', 'Alias 2']);
    });

    it('links topics when provided', async () => {
      mockArticlesFindMany.mockResolvedValue([]);
      mockReturning.mockResolvedValue([{
        id: 'new-article',
        tenantId: 'tenant-1',
        title: 'Article With Topics',
        body: 'Content',
        publishedYear: 2024,
      }]);
      mockArticlesFindFirst.mockResolvedValue({
        ...mockArticle,
        id: 'new-article',
        aliases: [],
        articleTopics: [{ topicId: 'topic-1', topic: { id: 'topic-1', name: 'AI' } }],
      });

      const result = await service.create({
        tenantId: 'tenant-1',
        title: 'Article With Topics',
        body: 'Content',
        publishedYear: 2024,
        aliases: [],
        topicIds: ['topic-1'],
      });

      expect(result.topics).toEqual([{ id: 'topic-1', name: 'AI' }]);
    });
  });

  describe('update', () => {
    it('returns null when article not found', async () => {
      mockArticlesFindFirst.mockResolvedValue(undefined);

      const result = await service.update('nonexistent', { title: 'New Title' });

      expect(result).toBeNull();
    });

    it('updates article fields', async () => {
      mockArticlesFindFirst
        .mockResolvedValueOnce(mockArticle)
        .mockResolvedValueOnce({ ...mockArticle, title: 'Updated Title' });
      mockWhere.mockResolvedValue(undefined);

      const result = await service.update('article-1', { title: 'Updated Title' });

      expect(result?.title).toBe('Updated Title');
    });

    it('updates aliases when provided', async () => {
      mockArticlesFindFirst
        .mockResolvedValueOnce(mockArticle)
        .mockResolvedValueOnce({
          ...mockArticle,
          aliases: [{ alias: 'New Alias' }],
        });
      mockWhere.mockResolvedValue(undefined);

      const result = await service.update('article-1', { aliases: ['New Alias'] });

      expect(result?.aliases).toEqual(['New Alias']);
    });

    it('updates needsReview flag', async () => {
      mockArticlesFindFirst
        .mockResolvedValueOnce(mockArticle)
        .mockResolvedValueOnce({ ...mockArticle, needsReview: true });
      mockWhere.mockResolvedValue(undefined);

      const result = await service.update('article-1', { needsReview: true });

      expect(result?.needsReview).toBe(true);
    });
  });

  describe('delete', () => {
    it('returns true when article is deleted', async () => {
      mockReturning.mockResolvedValue([{ id: 'article-1' }]);

      const result = await service.delete('article-1');

      expect(result).toBe(true);
    });

    it('returns false when article not found', async () => {
      mockReturning.mockResolvedValue([]);

      const result = await service.delete('nonexistent');

      expect(result).toBe(false);
    });
  });

  describe('findDuplicates', () => {
    it('finds duplicate by title match', async () => {
      mockArticlesFindMany.mockResolvedValue([
        { id: 'existing-1', title: 'Existing Title', aliases: [] },
      ]);

      const result = await service.findDuplicates('tenant-1', 'Existing Title', []);

      expect(result).toHaveLength(1);
      expect(result[0].matchType).toBe('title');
      expect(result[0].matchedValue).toBe('Existing Title');
    });

    it('finds duplicate by alias matching existing title', async () => {
      mockArticlesFindMany.mockResolvedValue([
        { id: 'existing-1', title: 'Some Title', aliases: [] },
      ]);

      const result = await service.findDuplicates('tenant-1', 'Different Title', ['Some Title']);

      expect(result).toHaveLength(1);
      expect(result[0].matchType).toBe('title');
    });

    it('finds duplicate by title matching existing alias', async () => {
      mockArticlesFindMany.mockResolvedValue([
        { id: 'existing-1', title: 'Some Title', aliases: [{ alias: 'My Alias' }] },
      ]);

      const result = await service.findDuplicates('tenant-1', 'My Alias', []);

      expect(result).toHaveLength(1);
      expect(result[0].matchType).toBe('alias');
    });

    it('finds duplicate by alias matching existing alias', async () => {
      mockArticlesFindMany.mockResolvedValue([
        { id: 'existing-1', title: 'Some Title', aliases: [{ alias: 'Shared Alias' }] },
      ]);

      const result = await service.findDuplicates('tenant-1', 'Different Title', ['Shared Alias']);

      expect(result).toHaveLength(1);
      expect(result[0].matchType).toBe('alias');
    });

    it('is case-insensitive', async () => {
      mockArticlesFindMany.mockResolvedValue([
        { id: 'existing-1', title: 'UPPERCASE TITLE', aliases: [] },
      ]);

      const result = await service.findDuplicates('tenant-1', 'uppercase title', []);

      expect(result).toHaveLength(1);
    });

    it('trims whitespace', async () => {
      mockArticlesFindMany.mockResolvedValue([
        { id: 'existing-1', title: '  Padded Title  ', aliases: [] },
      ]);

      const result = await service.findDuplicates('tenant-1', 'Padded Title', []);

      expect(result).toHaveLength(1);
    });

    it('returns empty array when no duplicates found', async () => {
      mockArticlesFindMany.mockResolvedValue([
        { id: 'existing-1', title: 'Unique Title', aliases: [] },
      ]);

      const result = await service.findDuplicates('tenant-1', 'Different Title', []);

      expect(result).toEqual([]);
    });
  });

  describe('getDuplicateWarnings', () => {
    it('returns warnings filtered by tenant', async () => {
      mockDuplicateWarningsFindMany.mockResolvedValue([
        {
          id: 'warning-1',
          newArticleId: 'article-1',
          existingArticleId: 'article-2',
          matchType: 'title',
          matchedValue: 'Duplicate',
          resolved: false,
          createdAt: '2024-01-01',
        },
      ]);
      mockFrom.mockReturnValue({
        where: vi.fn().mockResolvedValue([{ id: 'article-1' }]),
      });

      const result = await service.getDuplicateWarnings('tenant-1');

      expect(result).toHaveLength(1);
      expect(result[0].matchType).toBe('title');
    });

    it('returns empty array when no warnings exist', async () => {
      mockDuplicateWarningsFindMany.mockResolvedValue([]);
      mockFrom.mockReturnValue({
        where: vi.fn().mockResolvedValue([]),
      });

      const result = await service.getDuplicateWarnings('tenant-1');

      expect(result).toEqual([]);
    });
  });
});
