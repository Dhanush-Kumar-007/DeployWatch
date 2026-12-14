import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate';
import { validate } from '../../common/middleware/validate';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { overview } from './analytics.controller';
import { analyticsOverviewQuery } from './analytics.schema';

export const analyticsRoutes = Router();

analyticsRoutes.get(
  '/overview',
  authenticate,
  validate({ query: analyticsOverviewQuery }),
  asyncHandler(overview),
);
