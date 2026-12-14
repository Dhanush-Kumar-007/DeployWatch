import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate';
import { validate } from '../../common/middleware/validate';
import { asyncHandler } from '../../common/utils/asyncHandler';
import * as controller from './deployments.controller';
import {
  createDeploymentBody,
  idParams,
  listDeploymentsQuery,
  updateDeploymentBody,
  updateDeploymentStatusBody,
} from './deployments.schema';

export const deploymentsRoutes = Router();

deploymentsRoutes.post(
  '/',
  authenticate,
  validate({ body: createDeploymentBody }),
  asyncHandler(controller.create),
);
deploymentsRoutes.get(
  '/',
  authenticate,
  validate({ query: listDeploymentsQuery }),
  asyncHandler(controller.list),
);
deploymentsRoutes.get(
  '/:id',
  authenticate,
  validate({ params: idParams }),
  asyncHandler(controller.detail),
);
deploymentsRoutes.patch(
  '/:id',
  authenticate,
  validate({ params: idParams, body: updateDeploymentBody }),
  asyncHandler(controller.update),
);
deploymentsRoutes.patch(
  '/:id/status',
  authenticate,
  validate({ params: idParams, body: updateDeploymentStatusBody }),
  asyncHandler(controller.updateStatus),
);
deploymentsRoutes.delete(
  '/:id',
  authenticate,
  validate({ params: idParams }),
  asyncHandler(controller.remove),
);
