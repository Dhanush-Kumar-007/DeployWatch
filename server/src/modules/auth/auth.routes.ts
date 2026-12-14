import { Router } from 'express';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { authenticate } from '../../common/middleware/authenticate';
import { validate } from '../../common/middleware/validate';
import { createRateLimiter } from '../../common/middleware/rateLimiter';
import * as authController from './auth.controller';
import { loginSchema, registerSchema } from './auth.schema';

export const authRoutes = Router();
const authLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });

authRoutes.post(
  '/register',
  authLimiter,
  validate({ body: registerSchema }),
  asyncHandler(authController.register),
);
authRoutes.post(
  '/login',
  authLimiter,
  validate({ body: loginSchema }),
  asyncHandler(authController.login),
);
authRoutes.post('/refresh', asyncHandler(authController.refresh));
authRoutes.post('/logout', asyncHandler(authController.logout));
authRoutes.get('/me', authenticate, asyncHandler(authController.me));
