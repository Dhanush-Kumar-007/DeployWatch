import { Router } from 'express';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { authenticate } from '../../common/middleware/authenticate';
import { authorize } from '../../common/middleware/authorize';
import { validate } from '../../common/middleware/validate';
import * as usersController from './users.controller';
import { idParams, listUsersQuery, updateRoleBody } from './users.schema';

export const usersRoutes = Router();

usersRoutes.get(
  '/',
  authenticate,
  authorize('admin'),
  validate({ query: listUsersQuery }),
  asyncHandler(usersController.listUsers),
);
usersRoutes.patch(
  '/:id/role',
  authenticate,
  authorize('admin'),
  validate({ params: idParams, body: updateRoleBody }),
  asyncHandler(usersController.updateUserRole),
);
