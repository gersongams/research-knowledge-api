import { sqliteTable, text, integer, primaryKey } from 'drizzle-orm/sqlite-core';
import { relations, sql } from 'drizzle-orm';

// Tenants - enterprise customers
export const tenants = sqliteTable('tenants', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text('name').notNull(),
  primaryLocale: text('primary_locale').notNull().default('en-US'),
  createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text('updated_at').notNull().$defaultFn(() => new Date().toISOString()),
});

// Knowledge Articles
export const articles = sqliteTable('articles', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  tenantId: text('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  body: text('body').notNull(),
  publishedYear: integer('published_year').notNull(),
  needsReview: integer('needs_review', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
  updatedAt: text('updated_at').notNull().$defaultFn(() => new Date().toISOString()),
});

// Article Aliases - alternative titles
export const aliases = sqliteTable('aliases', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  articleId: text('article_id').notNull().references(() => articles.id, { onDelete: 'cascade' }),
  alias: text('alias').notNull(),
});

// Topics - for grouping articles
export const topics = sqliteTable('topics', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text('name').notNull().unique(),
  createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
});

// Article-Topic junction table (many-to-many)
export const articleTopics = sqliteTable('article_topics', {
  articleId: text('article_id').notNull().references(() => articles.id, { onDelete: 'cascade' }),
  topicId: text('topic_id').notNull().references(() => topics.id, { onDelete: 'cascade' }),
}, (table) => ({
  pk: primaryKey({ columns: [table.articleId, table.topicId] }),
}));

// Duplicate Warnings - stores detected duplicates
export const duplicateWarnings = sqliteTable('duplicate_warnings', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  newArticleId: text('new_article_id').notNull().references(() => articles.id, { onDelete: 'cascade' }),
  existingArticleId: text('existing_article_id').notNull().references(() => articles.id, { onDelete: 'cascade' }),
  matchType: text('match_type').notNull(), // 'title' or 'alias'
  matchedValue: text('matched_value').notNull(),
  resolved: integer('resolved', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
});

// Relations
export const tenantsRelations = relations(tenants, ({ many }) => ({
  articles: many(articles),
}));

export const articlesRelations = relations(articles, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [articles.tenantId],
    references: [tenants.id],
  }),
  aliases: many(aliases),
  articleTopics: many(articleTopics),
}));

export const aliasesRelations = relations(aliases, ({ one }) => ({
  article: one(articles, {
    fields: [aliases.articleId],
    references: [articles.id],
  }),
}));

export const topicsRelations = relations(topics, ({ many }) => ({
  articleTopics: many(articleTopics),
}));

export const articleTopicsRelations = relations(articleTopics, ({ one }) => ({
  article: one(articles, {
    fields: [articleTopics.articleId],
    references: [articles.id],
  }),
  topic: one(topics, {
    fields: [articleTopics.topicId],
    references: [topics.id],
  }),
}));

// Type exports
export type Tenant = typeof tenants.$inferSelect;
export type NewTenant = typeof tenants.$inferInsert;
export type Article = typeof articles.$inferSelect;
export type NewArticle = typeof articles.$inferInsert;
export type Alias = typeof aliases.$inferSelect;
export type NewAlias = typeof aliases.$inferInsert;
export type Topic = typeof topics.$inferSelect;
export type NewTopic = typeof topics.$inferInsert;
export type DuplicateWarning = typeof duplicateWarnings.$inferSelect;
