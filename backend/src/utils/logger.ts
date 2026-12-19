/* Minimal structured logger: JSON lines in production, readable text in development. */
import { env } from '../config/env';

type Level = 'info' | 'warn' | 'error';

function write(level: Level, message: string, context?: Record<string, unknown>) {
  if (env.NODE_ENV === 'test' && level === 'info') return;
  if (env.isProduction) {
    console[level](JSON.stringify({ level, message, time: new Date().toISOString(), ...context }));
  } else {
    console[level](`[${level}] ${message}`, context ?? '');
  }
}

export const logger = {
  info: (m: string, c?: Record<string, unknown>) => write('info', m, c),
  warn: (m: string, c?: Record<string, unknown>) => write('warn', m, c),
  error: (m: string, c?: Record<string, unknown>) => write('error', m, c),
};
