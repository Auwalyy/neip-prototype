import type { AuthenticatedAdmin } from '../services/auth.service';

declare global {
  namespace Express {
    interface Request {
      admin?: AuthenticatedAdmin;
    }
  }
}

export {};
