import { eq } from 'drizzle-orm';
import { db, articles, duplicateWarnings } from '../db/index.js';
import { eventBus } from './eventBus.js';
import { DuplicateArticleWarningEvent } from '../types/index.js';

export function initDuplicateWarningHandler() {
  eventBus.on('duplicate_article_warning', async (event: DuplicateArticleWarningEvent) => {
    console.log(`[DUPLICATE WARNING] Detected potential duplicate article:`);
    console.log(`  - New Article ID: ${event.newArticleId}`);
    console.log(`  - Existing Article ID: ${event.existingArticleId}`);
    console.log(`  - Match Type: ${event.matchType}`);
    console.log(`  - Matched Value: "${event.matchedValue}"`);
    console.log(`  - Tenant ID: ${event.tenantId}`);
    console.log(`  - Timestamp: ${event.timestamp.toISOString()}`);

    try {
      // Store the duplicate warning in the database
      await db.insert(duplicateWarnings).values({
        newArticleId: event.newArticleId,
        existingArticleId: event.existingArticleId,
        matchType: event.matchType,
        matchedValue: event.matchedValue,
      });

      // Mark the new article as needing review
      await db.update(articles)
        .set({ needsReview: true, updatedAt: new Date().toISOString() })
        .where(eq(articles.id, event.newArticleId));

      console.log(`[DUPLICATE WARNING] Stored warning and marked article for review.`);
    } catch (error) {
      console.error(`[DUPLICATE WARNING] Failed to process warning:`, error);
    }
  });

  console.log('[EVENTS] Duplicate warning handler initialized');
}
