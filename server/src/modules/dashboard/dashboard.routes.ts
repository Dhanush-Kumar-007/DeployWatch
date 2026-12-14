import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { summary } from './dashboard.controller';

export const dashboardRoutes = Router();

dashboardRoutes.get('/summary', authenticate, asyncHandler(summary));
