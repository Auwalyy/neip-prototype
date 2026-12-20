import { env } from './config/env';
import { prisma } from './config/prisma';
import { createApp } from './app';
import { logger } from './utils/logger';

const server = createApp().listen(env.PORT, () => {
  logger.info(`NEIP API listening on port ${env.PORT}`, { env: env.NODE_ENV });
});

async function shutdown(signal: string) {
  logger.info(`${signal} received, shutting down`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
