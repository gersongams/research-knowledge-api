import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { ZodError } from 'zod';
import { articleService } from '../services/articleService.js';
import { formatZodError, checkUnresolvedTemplateVars } from '../utils/validation.js';
import {
  CreateArticleSchema,
  UpdateArticleSchema,
  ListArticlesQuerySchema,
} from '../types/index.js';

export async function articleRoutes(fastify: FastifyInstance) {
  fastify.get('/articles', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const query = ListArticlesQuerySchema.parse(request.query);
      const result = await articleService.list(query);
      return {
        data: result.articles,
        pagination: {
          total: result.total,
          limit: query.limit,
          offset: query.offset,
        },
      };
    } catch (error) {
      if (error instanceof ZodError) {
        reply.status(400);
        return { error: formatZodError(error) };
      }
      throw error;
    }
  });

  fastify.get('/articles/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const article = await articleService.getById(request.params.id);
    if (!article) {
      reply.status(404);
      return { error: { message: 'Article not found', code: 'NOT_FOUND' } };
    }
    return article;
  });

  fastify.post('/articles', async (request: FastifyRequest, reply: FastifyReply) => {
    const unresolvedError = checkUnresolvedTemplateVars(request.body);
    if (unresolvedError) {
      reply.status(400);
      return { error: unresolvedError };
    }

    try {
      const data = CreateArticleSchema.parse(request.body);
      const article = await articleService.create(data);
      reply.status(201);
      return article;
    } catch (error) {
      if (error instanceof ZodError) {
        reply.status(400);
        return { error: formatZodError(error) };
      }
      throw error;
    }
  });

  fastify.put('/articles/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const unresolvedError = checkUnresolvedTemplateVars(request.body);
    if (unresolvedError) {
      reply.status(400);
      return { error: unresolvedError };
    }

    try {
      const data = UpdateArticleSchema.parse(request.body);
      const article = await articleService.update(request.params.id, data);
      if (!article) {
        reply.status(404);
        return { error: { message: 'Article not found', code: 'NOT_FOUND' } };
      }
      return article;
    } catch (error) {
      if (error instanceof ZodError) {
        reply.status(400);
        return { error: formatZodError(error) };
      }
      throw error;
    }
  });

  fastify.delete('/articles/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const deleted = await articleService.delete(request.params.id);
    if (!deleted) {
      reply.status(404);
      return { error: { message: 'Article not found', code: 'NOT_FOUND' } };
    }
    reply.status(204);
    return;
  });

  fastify.get('/tenants/:tenantId/duplicates', async (request: FastifyRequest<{ Params: { tenantId: string } }>) => {
    const warnings = await articleService.getDuplicateWarnings(request.params.tenantId);
    return { data: warnings };
  });
}
