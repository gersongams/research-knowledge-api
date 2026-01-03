import { describe, it, expect, vi, beforeEach } from 'vitest';
import { eventBus, EventMap } from './eventBus.js';

describe('eventBus', () => {
  beforeEach(() => {
    eventBus.removeAllListeners();
  });

  it('emits and receives duplicate_article_warning events', () => {
    const handler = vi.fn();
    const event: EventMap['duplicate_article_warning'] = {
      newArticleId: 'new-123',
      existingArticleId: 'existing-456',
      tenantId: 'tenant-789',
      matchType: 'title',
      matchedValue: 'Test Article',
      timestamp: new Date(),
    };

    eventBus.on('duplicate_article_warning', handler);
    eventBus.emit('duplicate_article_warning', event);

    expect(handler).toHaveBeenCalledWith(event);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('supports multiple listeners for same event', () => {
    const handler1 = vi.fn();
    const handler2 = vi.fn();
    const event: EventMap['duplicate_article_warning'] = {
      newArticleId: 'new-123',
      existingArticleId: 'existing-456',
      tenantId: 'tenant-789',
      matchType: 'alias',
      matchedValue: 'Test Alias',
      timestamp: new Date(),
    };

    eventBus.on('duplicate_article_warning', handler1);
    eventBus.on('duplicate_article_warning', handler2);
    eventBus.emit('duplicate_article_warning', event);

    expect(handler1).toHaveBeenCalledWith(event);
    expect(handler2).toHaveBeenCalledWith(event);
  });

  it('does not call removed listeners', () => {
    const handler = vi.fn();
    const event: EventMap['duplicate_article_warning'] = {
      newArticleId: 'new-123',
      existingArticleId: 'existing-456',
      tenantId: 'tenant-789',
      matchType: 'title',
      matchedValue: 'Test',
      timestamp: new Date(),
    };

    eventBus.on('duplicate_article_warning', handler);
    eventBus.off('duplicate_article_warning', handler);
    eventBus.emit('duplicate_article_warning', event);

    expect(handler).not.toHaveBeenCalled();
  });

  it('handles events with title matchType', () => {
    const handler = vi.fn();
    const event: EventMap['duplicate_article_warning'] = {
      newArticleId: 'new-123',
      existingArticleId: 'existing-456',
      tenantId: 'tenant-789',
      matchType: 'title',
      matchedValue: 'Duplicate Title',
      timestamp: new Date(),
    };

    eventBus.on('duplicate_article_warning', handler);
    eventBus.emit('duplicate_article_warning', event);

    expect(handler).toHaveBeenCalledWith(expect.objectContaining({ matchType: 'title' }));
  });

  it('handles events with alias matchType', () => {
    const handler = vi.fn();
    const event: EventMap['duplicate_article_warning'] = {
      newArticleId: 'new-123',
      existingArticleId: 'existing-456',
      tenantId: 'tenant-789',
      matchType: 'alias',
      matchedValue: 'Duplicate Alias',
      timestamp: new Date(),
    };

    eventBus.on('duplicate_article_warning', handler);
    eventBus.emit('duplicate_article_warning', event);

    expect(handler).toHaveBeenCalledWith(expect.objectContaining({ matchType: 'alias' }));
  });
});
