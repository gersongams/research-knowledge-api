import Fastify from 'fastify';
import { articleRoutes } from './routes/articles.js';
import { tenantRoutes } from './routes/tenants.js';
import { topicRoutes } from './routes/topics.js';
import { initDuplicateWarningHandler } from './events/duplicateHandler.js';

const PORT = parseInt(process.env.PORT || '3001', 10);

const fastify = Fastify({
  logger: {
    level: 'info',
    transport: {
      target: 'pino-pretty',
      options: {
        translateTime: 'HH:MM:ss Z',
        ignore: 'pid,hostname',
      },
    },
  },
});

// Initialize event handlers
initDuplicateWarningHandler();

// Register routes
fastify.register(articleRoutes);
fastify.register(tenantRoutes);
fastify.register(topicRoutes);

// Health check
fastify.get('/health', async () => ({ status: 'ok', service: 'knowledge-base-api' }));

// Global error handler
fastify.setErrorHandler((error, request, reply) => {
  const err = error as Error & { code?: string; statusCode?: number };
  const errorCode = err.code;

  // Handle Fastify JSON parsing errors - return 400 instead of 500
  const jsonParseErrors = [
    'FST_ERR_CTP_EMPTY_JSON_BODY',
    'FST_ERR_CTP_INVALID_MEDIA_TYPE',
    'FST_ERR_CTP_INVALID_CONTENT_LENGTH',
  ];

  if (errorCode && jsonParseErrors.includes(errorCode)) {
    reply.status(400).send({
      error: {
        message: 'Invalid request body. Ensure you are sending valid JSON with Content-Type: application/json',
        code: 'VALIDATION_ERROR',
      },
    });
    return;
  }

  // Handle JSON syntax errors
  if (err.message?.includes('JSON') || err.message?.includes('Unexpected token')) {
    reply.status(400).send({
      error: {
        message: 'Invalid JSON in request body.',
        code: 'VALIDATION_ERROR',
        hint: err.message,
      },
    });
    return;
  }

  const statusCode = err.statusCode || (reply.statusCode >= 400 ? reply.statusCode : 500);

  fastify.log.error({
    err,
    request: {
      method: request.method,
      url: request.url,
    },
  });

  reply.status(statusCode).send({
    error: {
      message: err.message || 'Internal server error',
      code: statusCode === 400 ? 'VALIDATION_ERROR' : statusCode === 404 ? 'NOT_FOUND' : 'INTERNAL_ERROR',
    },
  });
});

// Start server
const start = async () => {
  try {
    await fastify.listen({ port: PORT, host: '0.0.0.0' });
    console.log(`Knowledge Base API running at http://localhost:${PORT}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
