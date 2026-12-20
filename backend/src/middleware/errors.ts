import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import multer from 'multer';
import { ApiError } from '../utils/http';
import { logger } from '../utils/logger';
import { env } from '../config/env';

export function notFound(req: Request, _res: Response, next: NextFunction) {
  next(new ApiError(404, 'ROUTE_NOT_FOUND', `No route for ${req.method} ${req.path}`));
}

/** Centralised error handler: every error leaves as { error: { code, message, details? } }. */
 
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  let apiError: ApiError;
  if (err instanceof ApiError) {
    apiError = err;
  } else if (err instanceof multer.MulterError) {
    apiError = err.code === 'LIMIT_FILE_SIZE'
      ? new ApiError(413, 'FILE_TOO_LARGE', `The file exceeds the ${env.MAX_UPLOAD_MB} MB upload limit.`)
      : ApiError.badRequest(err.message);
  } else if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
    apiError = ApiError.notFound();
  } else if (err instanceof SyntaxError && 'body' in (err as object)) {
    apiError = ApiError.badRequest('Malformed JSON body');
  } else {
    logger.error('Unhandled error', { path: req.path, method: req.method, error: (err as Error)?.stack ?? String(err) });
    apiError = new ApiError(500, 'INTERNAL_ERROR', 'An unexpected error occurred.');
  }
  res.status(apiError.status).json({
    error: { code: apiError.code, message: apiError.message, ...(apiError.details !== undefined && { details: apiError.details }) },
  });
}
