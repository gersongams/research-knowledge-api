import { EventEmitter } from 'events';
import { DuplicateArticleWarningEvent } from '../types/index.js';

export type EventMap = {
  duplicate_article_warning: DuplicateArticleWarningEvent;
};

class TypedEventEmitter {
  private emitter = new EventEmitter();

  emit<K extends keyof EventMap>(event: K, data: EventMap[K]): boolean {
    return this.emitter.emit(event, data);
  }

  on<K extends keyof EventMap>(event: K, listener: (data: EventMap[K]) => void): this {
    this.emitter.on(event, listener);
    return this;
  }

  off<K extends keyof EventMap>(event: K, listener: (data: EventMap[K]) => void): this {
    this.emitter.off(event, listener);
    return this;
  }

  removeAllListeners(): this {
    this.emitter.removeAllListeners();
    return this;
  }
}

// Singleton event bus
export const eventBus = new TypedEventEmitter();
