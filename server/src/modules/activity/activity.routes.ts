import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate';
import { validate } from '../../common/middleware/validate';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { list } from './activity.controller';
import { listActivityQuery } from './activity.schema';

export const activityRoutes = Router();
activityRoutes.get('/', authenticate, validate({ query: listActivityQuery }), asyncHandler(list));
