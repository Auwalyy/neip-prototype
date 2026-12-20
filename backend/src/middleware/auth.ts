import type { NextFunction, Request, Response } from 'express';
import type { AdminRole } from '@prisma/client';
import { AUTH_COOKIE, verifyToken } from '../services/auth.service';
import { ApiError } from '../utils/http';

/** Require a valid admin session (httpOnly cookie). */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token: string | undefined = req.cookies?.[AUTH_COOKIE];
  if (!token) return next(ApiError.unauthorized());
  try {
    req.admin = await verifyToken(token);
    next();
  } catch (err) {
    next(err);
  }
}

/** Restrict a route to the given roles. Must run after requireAuth. */
export function requireRole(...roles: AdminRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.admin) return next(ApiError.unauthorized());
    if (!roles.includes(req.admin.role)) return next(ApiError.forbidden());
    next();
  };
}
