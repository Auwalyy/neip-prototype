import { Router } from 'express';
import * as c from '../controllers/auth.controller';
import { requireAuth } from '../middleware/auth';
import { loginLimiter } from '../middleware/security';
import { validate } from '../middleware/validate';
import { loginBody } from '../validators/admin.validators';

export const authRouter = Router();

authRouter.post('/login', loginLimiter, validate('body', loginBody), c.login);
authRouter.post('/logout', requireAuth, c.logout);
authRouter.get('/me', requireAuth, c.me);
