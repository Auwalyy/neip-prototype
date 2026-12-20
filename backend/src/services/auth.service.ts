import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import type { AdminRole } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/http';

export const BCRYPT_ROUNDS = 12;
export const AUTH_COOKIE = 'neip_session';

export interface TokenPayload {
  sub: string;
  role: AdminRole;
  jti: string;
  iat: number;
  exp: number;
}

export interface AuthenticatedAdmin {
  id: number;
  name: string;
  email: string;
  role: AdminRole;
  jti: string;
  tokenExpiresAt: Date;
}

// A fixed hash compared against when the email is unknown, so response time
// does not reveal whether an account exists.
const DUMMY_HASH = bcrypt.hashSync('neip-timing-equaliser', BCRYPT_ROUNDS);

export function hashPassword(password: string) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 10) return 'Password must be at least 10 characters.';
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    return 'Password must contain upper-case and lower-case letters and a number.';
  }
  return null;
}

export async function login(email: string, password: string) {
  const admin = await prisma.administrator.findUnique({ where: { email: email.trim().toLowerCase() } });
  const valid = await bcrypt.compare(password, admin?.passwordHash ?? DUMMY_HASH);
  if (!admin || !valid || !admin.isActive) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'The email address or password is incorrect.');
  }
  const jti = randomUUID();
  const token = jwt.sign({ role: admin.role, jti }, env.JWT_SECRET, {
    subject: String(admin.id),
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
    algorithm: 'HS256',
    issuer: 'neip-api',
  });
  const { exp } = jwt.decode(token) as TokenPayload;
  await prisma.administrator.update({ where: { id: admin.id }, data: { lastLogin: new Date() } });
  return {
    token,
    expiresAt: new Date(exp * 1000),
    admin: { id: admin.id, name: admin.name, email: admin.email, role: admin.role },
  };
}

/** Verify a token, reject revoked ones, and confirm the account is still active. */
export async function verifyToken(token: string): Promise<AuthenticatedAdmin> {
  let payload: TokenPayload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'], issuer: 'neip-api' }) as TokenPayload;
  } catch (err) {
    const expired = err instanceof jwt.TokenExpiredError;
    throw new ApiError(401, expired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN', expired ? 'Your session has expired. Please sign in again.' : 'Invalid session.');
  }
  const [revoked, admin] = await Promise.all([
    prisma.revokedToken.findUnique({ where: { jti: payload.jti } }),
    prisma.administrator.findUnique({ where: { id: Number(payload.sub) } }),
  ]);
  if (revoked) throw new ApiError(401, 'TOKEN_REVOKED', 'This session has been signed out.');
  if (!admin || !admin.isActive) throw new ApiError(401, 'INVALID_TOKEN', 'Invalid session.');
  return { id: admin.id, name: admin.name, email: admin.email, role: admin.role, jti: payload.jti, tokenExpiresAt: new Date(payload.exp * 1000) };
}

export async function revokeToken(jti: string, expiresAt: Date) {
  await prisma.revokedToken.upsert({ where: { jti }, create: { jti, expiresAt }, update: {} });
  // Housekeeping: drop entries for tokens that have expired anyway.
  await prisma.revokedToken.deleteMany({ where: { expiresAt: { lt: new Date() } } });
}
