import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { ZodError } from 'zod';
import { topicService } from '../services/topicService.js';
import { formatZodError } from '../utils/validation.js';
import { CreateTopicSchema } from '../types/index.js';

export async function topicRoutes(fastify: FastifyInstance) {
  fastify.get('/topics', async () => {
    const topics = await topicService.list();
    return { data: topics };
  });

  fastify.get('/topics/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const topic = await topicService.getById(request.params.id);
    if (!topic) {
      reply.status(404);
      return { error: { message: 'Topic not found', code: 'NOT_FOUND' } };
    }
    return topic;
  });

  fastify.post('/topics', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const data = CreateTopicSchema.parse(request.body);
      const topic = await topicService.create(data);
      reply.status(201);
      return topic;
    } catch (error) {
      if (error instanceof ZodError) {
        reply.status(400);
        return { error: formatZodError(error) };
      }
      throw error;
    }
  });

  fastify.delete('/topics/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const deleted = await topicService.delete(request.params.id);
    if (!deleted) {
      reply.status(404);
      return { error: { message: 'Topic not found', code: 'NOT_FOUND' } };
    }
    reply.status(204);
    return;
  });
}
