import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate';
import { validate } from '../../common/middleware/validate';
import { asyncHandler } from '../../common/utils/asyncHandler';
import * as controller from './incidents.controller';
import {
  addIncidentUpdateBody,
  createIncidentBody,
  idParams,
  listIncidentsQuery,
  updateIncidentBody,
  updateIncidentStatusBody,
} from './incidents.schema';

export const incidentsRoutes = Router();

incidentsRoutes.post(
  '/',
  authenticate,
  validate({ body: createIncidentBody }),
  asyncHandler(controller.create),
);
incidentsRoutes.get(
  '/',
  authenticate,
  validate({ query: listIncidentsQuery }),
  asyncHandler(controller.list),
);
incidentsRoutes.get(
  '/:id',
  authenticate,
  validate({ params: idParams }),
  asyncHandler(controller.detail),
);
incidentsRoutes.patch(
  '/:id',
  authenticate,
  validate({ params: idParams, body: updateIncidentBody }),
  asyncHandler(controller.update),
);
incidentsRoutes.patch(
  '/:id/status',
  authenticate,
  validate({ params: idParams, body: updateIncidentStatusBody }),
  asyncHandler(controller.updateStatus),
);
incidentsRoutes.post(
  '/:id/updates',
  authenticate,
  validate({ params: idParams, body: addIncidentUpdateBody }),
  asyncHandler(controller.addUpdate),
);
incidentsRoutes.delete(
  '/:id',
  authenticate,
  validate({ params: idParams }),
  asyncHandler(controller.remove),
);
