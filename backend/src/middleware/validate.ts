import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny, z } from 'zod';
import { ApiError } from '../utils/http';

type Source = 'query' | 'body' | 'params';

/**
 * Validate and coerce part of the request. The parsed value is stored on
 * res.locals[source] (Express 5 makes req.query read-only).
 */
export function validate<S extends ZodTypeAny>(source: Source, schema: S) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((i) => ({ field: i.path.join('.') || source, message: i.message }));
      return next(new ApiError(400, 'VALIDATION_ERROR', `Invalid request ${source}`, details));
    }
    res.locals[source] = result.data;
    next();
  };
}

export function parsed<S extends ZodTypeAny>(res: Response, source: Source): z.infer<S> {
  return res.locals[source] as z.infer<S>;
}
