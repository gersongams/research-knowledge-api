import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockInsert = vi.fn();
const mockUpdate = vi.fn();
const mockValues = vi.fn();
const mockSet = vi.fn();
const mockWhere = vi.fn();
const mockEventBusOn = vi.fn();

vi.mock('../db/index.js', () => ({
  db: {
    insert: () => ({ values: mockValues }),
    update: () => ({ set: mockSet }),
  },
  articles: { id: 'id' },
  duplicateWarnings: {},
}));

vi.mock('./eventBus.js', () => ({
  eventBus: {
    on: (event: string, handler: Function) => mockEventBusOn(event, handler),
  },
}));

mockValues.mockResolvedValue(undefined);
mockSet.mockReturnValue({ where: mockWhere });
mockWhere.mockResolvedValue(undefined);

import { initDuplicateWarningHandler } from './duplicateHandler.js';

describe('duplicateHandler', () => {
  let capturedHandler: Function;

  beforeEach(() => {
    vi.clearAllMocks();
    mockValues.mockResolvedValue(undefined);
    mockSet.mockReturnValue({ where: mockWhere });
    mockWhere.mockResolvedValue(undefined);

    mockEventBusOn.mockImplementation((event, handler) => {
      if (event === 'duplicate_article_warning') {
        capturedHandler = handler;
      }
    });
  });

  it('registers handler on duplicate_article_warning event', () => {
    initDuplicateWarningHandler();

    expect(mockEventBusOn).toHaveBeenCalledWith('duplicate_article_warning', expect.any(Function));
  });

  it('stores warning in database when event is received', async () => {
    initDuplicateWarningHandler();

    const event = {
      newArticleId: 'new-123',
      existingArticleId: 'existing-456',
      tenantId: 'tenant-789',
      matchType: 'title' as const,
      matchedValue: 'Duplicate Title',
      timestamp: new Date(),
    };

    await capturedHandler(event);

    expect(mockValues).toHaveBeenCalledWith({
      newArticleId: 'new-123',
      existingArticleId: 'existing-456',
      matchType: 'title',
      matchedValue: 'Duplicate Title',
    });
  });

  it('marks article as needing review', async () => {
    initDuplicateWarningHandler();

    const event = {
      newArticleId: 'new-123',
      existingArticleId: 'existing-456',
      tenantId: 'tenant-789',
      matchType: 'alias' as const,
      matchedValue: 'Duplicate Alias',
      timestamp: new Date(),
    };

    await capturedHandler(event);

    expect(mockSet).toHaveBeenCalledWith(expect.objectContaining({
      needsReview: true,
    }));
  });

  it('handles database errors gracefully', async () => {
    mockValues.mockRejectedValue(new Error('Database error'));
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    initDuplicateWarningHandler();

    const event = {
      newArticleId: 'new-123',
      existingArticleId: 'existing-456',
      tenantId: 'tenant-789',
      matchType: 'title' as const,
      matchedValue: 'Test',
      timestamp: new Date(),
    };

    await capturedHandler(event);

    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining('[DUPLICATE WARNING] Failed to process warning:'),
      expect.any(Error)
    );

    consoleSpy.mockRestore();
  });

  it('logs event details to console', async () => {
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    initDuplicateWarningHandler();

    const event = {
      newArticleId: 'new-123',
      existingArticleId: 'existing-456',
      tenantId: 'tenant-789',
      matchType: 'title' as const,
      matchedValue: 'Test Title',
      timestamp: new Date('2024-01-01T00:00:00Z'),
    };

    await capturedHandler(event);

    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('[DUPLICATE WARNING]'));
    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('new-123'));
    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('existing-456'));

    consoleSpy.mockRestore();
  });
});
