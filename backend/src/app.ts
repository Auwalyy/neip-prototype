import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { errorHandler, notFound } from './middleware/errors';
import { logger } from './utils/logger';
import { apiLimiter, checkOrigin } from './middleware/security';
import { adminRouter } from './routes/admin.routes';
import { authRouter } from './routes/auth.routes';
import { publicRouter } from './routes/public.routes';
import { postgisVersion } from './services/geo.service';

export function createApp() {
  const app = express();
  app.set('trust proxy', env.TRUST_PROXY);
  app.disable('x-powered-by');

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || env.corsOrigins.includes(origin)),
      credentials: true,
      methods: ['GET', 'POST', 'DELETE'],
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  /** Liveness + database/PostGIS readiness. */
  app.get('/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: 'ok', database: 'connected', postgis: await postgisVersion(), time: new Date().toISOString() });
    } catch (err) {
      // Logged (not returned) so a failing platform health check shows its cause in the deploy logs.
      logger.error('Health check: database unreachable', { error: (err as Error)?.message?.split('\n').slice(-3).join(' ') });
      res.status(503).json({ status: 'degraded', database: 'unreachable' });
    }
  });

  const api = express.Router();
  api.use(apiLimiter);
  api.use(checkOrigin);
  api.use('/auth', authRouter);
  api.use('/admin', adminRouter);
  api.use('/', publicRouter);
  app.use('/api/v1', api);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
