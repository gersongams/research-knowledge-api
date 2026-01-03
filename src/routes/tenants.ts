import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { ZodError } from 'zod';
import { tenantService } from '../services/tenantService.js';
import { formatZodError } from '../utils/validation.js';
import { CreateTenantSchema } from '../types/index.js';

export async function tenantRoutes(fastify: FastifyInstance) {
  fastify.get('/tenants', async () => {
    const tenants = await tenantService.list();
    return { data: tenants };
  });

  fastify.get('/tenants/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const tenant = await tenantService.getById(request.params.id);
    if (!tenant) {
      reply.status(404);
      return { error: { message: 'Tenant not found', code: 'NOT_FOUND' } };
    }
    return tenant;
  });

  fastify.post('/tenants', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const data = CreateTenantSchema.parse(request.body);
      const tenant = await tenantService.create(data);
      reply.status(201);
      return tenant;
    } catch (error) {
      if (error instanceof ZodError) {
        reply.status(400);
        return { error: formatZodError(error) };
      }
      throw error;
    }
  });

  fastify.delete('/tenants/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const deleted = await tenantService.delete(request.params.id);
    if (!deleted) {
      reply.status(404);
      return { error: { message: 'Tenant not found', code: 'NOT_FOUND' } };
    }
    reply.status(204);
    return;
  });
}
