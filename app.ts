import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import swaggerUi from 'swagger-ui-express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import prisma from './prisma/client.ts';
import logger from './src/logger.ts';
import { corsMiddleware } from './src/middleware/cors.ts';
import { removeTempFile } from './src/middleware/upload.ts';
import { generateOpenApiDocument } from './src/openapi.ts';
import authRoutes from './src/routes/auth.routes.ts';
import announcementsRoutes from './src/routes/announcements.routes.ts';

const app = express();
app.use(pinoHttp({ logger }));
app.use(helmet());
app.use(corsMiddleware);
app.use(express.json());
app.use('/auth', authRoutes);
app.use('/announcements', announcementsRoutes);
const document = generateOpenApiDocument();
app.get('/openapi.json', (_req, res) => res.json(document));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(document));
app.get('/', (_req, res) => res.json({ name: 'Announcements API', docs: '/api-docs' }));
app.use((_req, res) => { res.status(404).json({ error: 'Not found' }); });
app.use(async (err: { status?: number; code?: string; type?: string; message?: string }, req: Request, res: Response, next: NextFunction) => {
  if (req.file) await removeTempFile(req.file.path);
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Validation failed', details: [{ path: 'body', message: 'Invalid JSON' }] });
  if (err.code === 'P2002') return res.status(409).json({ error: 'Username or email already taken' });
  if (err.code === 'P2025') return res.status(404).json({ error: 'Resource not found' });
  if (err.status && err.status >= 400 && err.status < 500) return res.status(err.status).json({ error: err.message });
  if (err.status === 502 || err.status === 503) {
    logger.warn({ status: err.status }, 'Image service unavailable');
    return res.status(err.status).json({ error: err.message });
  }
  logger.error({ err }, 'Unhandled request error');
  res.status(500).json({ error: 'Internal server error' });
});

async function start() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'replace_with_a_random_secret') throw new Error('Set JWT_SECRET in .env before starting');
  const port = Number(process.env.PORT ?? 3000);
  await prisma.$connect();
  app.listen(port, '0.0.0.0', () => logger.info({ port }, `API documentation: http://localhost:${port}/api-docs`));
}
if (process.env.NODE_ENV !== 'test') start().catch(error => { logger.error({ err: error }, 'Server startup failed'); process.exitCode = 1; });
export default app;
