import type { CookieOptions, Request, Response } from 'express';
import type { z } from 'zod';
import { env } from '../config/env';
import { AUTH_COOKIE, login as doLogin, revokeToken } from '../services/auth.service';
import { sendData } from '../utils/http';
import type { loginBody } from '../validators/admin.validators';

function cookieOptions(expires?: Date): CookieOptions {
  return {
    httpOnly: true,
    secure: env.isProduction || env.COOKIE_SAMESITE === 'none',
    sameSite: env.COOKIE_SAMESITE,
    path: '/',
    ...(expires && { expires }),
  };
}

export async function login(_req: Request, res: Response) {
  const { email, password } = res.locals.body as z.infer<typeof loginBody>;
  const result = await doLogin(email, password);
  res.cookie(AUTH_COOKIE, result.token, cookieOptions(result.expiresAt));
  sendData(res, { admin: result.admin, expiresAt: result.expiresAt });
}

export async function logout(req: Request, res: Response) {
  if (req.admin) await revokeToken(req.admin.jti, req.admin.tokenExpiresAt);
  res.clearCookie(AUTH_COOKIE, cookieOptions());
  sendData(res, { signedOut: true });
}

export async function me(req: Request, res: Response) {
  const a = req.admin!;
  sendData(res, { admin: { id: a.id, name: a.name, email: a.email, role: a.role }, expiresAt: a.tokenExpiresAt });
}
