import { eq, and, or, like, sql, inArray } from 'drizzle-orm';
import { db, articles, aliases, topics, articleTopics, duplicateWarnings, Article } from '../db/index.js';
import { eventBus } from '../events/eventBus.js';
import {
  CreateArticle,
  UpdateArticle,
  ListArticlesQuery,
  ArticleResponse,
  DuplicateWarningResponse,
} from '../types/index.js';

export class ArticleService {
  async list(query: ListArticlesQuery): Promise<{ articles: ArticleResponse[]; total: number }> {
    const conditions = [];

    if (query.tenantId) {
      conditions.push(eq(articles.tenantId, query.tenantId));
    }

    if (query.publishedYear) {
      conditions.push(eq(articles.publishedYear, query.publishedYear));
    }

    if (query.title) {
      const searchTerm = `%${query.title.toLowerCase()}%`;
      const matchingAliasArticleIds = await db
        .select({ articleId: aliases.articleId })
        .from(aliases)
        .where(like(sql`lower(${aliases.alias})`, searchTerm));

      const aliasArticleIds = matchingAliasArticleIds.map(a => a.articleId);

      if (aliasArticleIds.length > 0) {
        conditions.push(
          or(
            like(sql`lower(${articles.title})`, searchTerm),
            inArray(articles.id, aliasArticleIds)
          )!
        );
      } else {
        conditions.push(like(sql`lower(${articles.title})`, searchTerm));
      }
    }

    const countResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(articles)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    const total = Number(countResult[0]?.count ?? 0);

    const articleRows = await db.query.articles.findMany({
      where: conditions.length > 0 ? and(...conditions) : undefined,
      with: {
        aliases: true,
        articleTopics: {
          with: {
            topic: true,
          },
        },
      },
      limit: query.limit,
      offset: query.offset,
      orderBy: (articles, { desc }) => [desc(articles.createdAt)],
    });

    let filteredArticles = articleRows;
    if (query.topicId) {
      filteredArticles = articleRows.filter(article =>
        article.articleTopics.some(at => at.topicId === query.topicId)
      );
    }

    const result: ArticleResponse[] = filteredArticles.map(article => ({
      id: article.id,
      tenantId: article.tenantId,
      title: article.title,
      body: article.body,
      publishedYear: article.publishedYear,
      needsReview: article.needsReview,
      aliases: article.aliases.map(a => a.alias),
      topics: article.articleTopics.map(at => ({
        id: at.topic.id,
        name: at.topic.name,
      })),
      createdAt: article.createdAt,
      updatedAt: article.updatedAt,
    }));

    return { articles: result, total };
  }

  async getById(id: string): Promise<ArticleResponse | null> {
    const article = await db.query.articles.findFirst({
      where: eq(articles.id, id),
      with: {
        aliases: true,
        articleTopics: {
          with: {
            topic: true,
          },
        },
      },
    });

    if (!article) return null;

    return {
      id: article.id,
      tenantId: article.tenantId,
      title: article.title,
      body: article.body,
      publishedYear: article.publishedYear,
      needsReview: article.needsReview,
      aliases: article.aliases.map(a => a.alias),
      topics: article.articleTopics.map(at => ({
        id: at.topic.id,
        name: at.topic.name,
      })),
      createdAt: article.createdAt,
      updatedAt: article.updatedAt,
    };
  }

  async create(data: CreateArticle): Promise<ArticleResponse> {
    const duplicates = await this.findDuplicates(data.tenantId, data.title, data.aliases);

    const [newArticle] = await db.insert(articles).values({
      tenantId: data.tenantId,
      title: data.title,
      body: data.body,
      publishedYear: data.publishedYear,
    }).returning();

    if (data.aliases.length > 0) {
      await db.insert(aliases).values(
        data.aliases.map(alias => ({
          articleId: newArticle.id,
          alias,
        }))
      );
    }

    if (data.topicIds.length > 0) {
      await db.insert(articleTopics).values(
        data.topicIds.map(topicId => ({
          articleId: newArticle.id,
          topicId,
        }))
      );
    }

    for (const duplicate of duplicates) {
      eventBus.emit('duplicate_article_warning', {
        newArticleId: newArticle.id,
        existingArticleId: duplicate.articleId,
        tenantId: data.tenantId,
        matchType: duplicate.matchType,
        matchedValue: duplicate.matchedValue,
        timestamp: new Date(),
      });
    }

    return (await this.getById(newArticle.id))!;
  }

  async update(id: string, data: UpdateArticle): Promise<ArticleResponse | null> {
    const existing = await db.query.articles.findFirst({
      where: eq(articles.id, id),
    });

    if (!existing) return null;

    const updateData: Partial<Article> = { updatedAt: new Date().toISOString() };
    if (data.title !== undefined) updateData.title = data.title;
    if (data.body !== undefined) updateData.body = data.body;
    if (data.publishedYear !== undefined) updateData.publishedYear = data.publishedYear;
    if (data.needsReview !== undefined) updateData.needsReview = data.needsReview;

    await db.update(articles).set(updateData).where(eq(articles.id, id));

    if (data.aliases !== undefined) {
      await db.delete(aliases).where(eq(aliases.articleId, id));
      if (data.aliases.length > 0) {
        await db.insert(aliases).values(
          data.aliases.map(alias => ({
            articleId: id,
            alias,
          }))
        );
      }
    }

    if (data.topicIds !== undefined) {
      await db.delete(articleTopics).where(eq(articleTopics.articleId, id));
      if (data.topicIds.length > 0) {
        await db.insert(articleTopics).values(
          data.topicIds.map(topicId => ({
            articleId: id,
            topicId,
          }))
        );
      }
    }

    return this.getById(id);
  }

  async delete(id: string): Promise<boolean> {
    const result = await db.delete(articles).where(eq(articles.id, id)).returning();
    return result.length > 0;
  }

  async findDuplicates(
    tenantId: string,
    title: string,
    newAliases: string[]
  ): Promise<{ articleId: string; matchType: 'title' | 'alias'; matchedValue: string }[]> {
    const duplicates: { articleId: string; matchType: 'title' | 'alias'; matchedValue: string }[] = [];
    const normalizedTitle = title.toLowerCase().trim();
    const normalizedAliases = newAliases.map(a => a.toLowerCase().trim());

    const tenantArticles = await db.query.articles.findMany({
      where: eq(articles.tenantId, tenantId),
      with: {
        aliases: true,
      },
    });

    for (const article of tenantArticles) {
      const existingTitle = article.title.toLowerCase().trim();
      const existingAliases = article.aliases.map(a => a.alias.toLowerCase().trim());

      if (normalizedTitle === existingTitle) {
        duplicates.push({
          articleId: article.id,
          matchType: 'title',
          matchedValue: title,
        });
        continue;
      }

      if (existingAliases.includes(normalizedTitle)) {
        duplicates.push({
          articleId: article.id,
          matchType: 'alias',
          matchedValue: title,
        });
        continue;
      }

      for (const alias of normalizedAliases) {
        if (alias === existingTitle) {
          duplicates.push({
            articleId: article.id,
            matchType: 'title',
            matchedValue: newAliases[normalizedAliases.indexOf(alias)],
          });
          break;
        }

        if (existingAliases.includes(alias)) {
          duplicates.push({
            articleId: article.id,
            matchType: 'alias',
            matchedValue: newAliases[normalizedAliases.indexOf(alias)],
          });
          break;
        }
      }
    }

    return duplicates;
  }

  async getDuplicateWarnings(tenantId: string): Promise<DuplicateWarningResponse[]> {
    const warnings = await db.query.duplicateWarnings.findMany({
      where: eq(
        duplicateWarnings.newArticleId,
        sql`(SELECT id FROM articles WHERE tenant_id = ${tenantId})`
      ),
      orderBy: (w, { desc }) => [desc(w.createdAt)],
    });

    const tenantArticleIds = await db
      .select({ id: articles.id })
      .from(articles)
      .where(eq(articles.tenantId, tenantId));

    const tenantIds = new Set(tenantArticleIds.map(a => a.id));

    const allWarnings = await db.query.duplicateWarnings.findMany({
      orderBy: (w, { desc }) => [desc(w.createdAt)],
    });

    return allWarnings
      .filter(w => tenantIds.has(w.newArticleId))
      .map(w => ({
        id: w.id,
        newArticleId: w.newArticleId,
        existingArticleId: w.existingArticleId,
        matchType: w.matchType,
        matchedValue: w.matchedValue,
        resolved: w.resolved,
        createdAt: w.createdAt,
      }));
  }
}

export const articleService = new ArticleService();
