import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate';
import { authorize } from '../../common/middleware/authorize';
import { validate } from '../../common/middleware/validate';
import { asyncHandler } from '../../common/utils/asyncHandler';
import * as controller from './projects.controller';
import { addMemberBody, createProjectBody, idParams, listProjectsQuery, memberParams, updateProjectBody } from './projects.schema';

export const projectsRoutes = Router();

projectsRoutes.post('/', authenticate, authorize('admin', 'developer'), validate({ body: createProjectBody }), asyncHandler(controller.create));
projectsRoutes.get('/', authenticate, validate({ query: listProjectsQuery }), asyncHandler(controller.list));
projectsRoutes.get('/:id', authenticate, validate({ params: idParams }), asyncHandler(controller.detail));
projectsRoutes.patch('/:id', authenticate, validate({ params: idParams, body: updateProjectBody }), asyncHandler(controller.update));
projectsRoutes.post('/:id/archive', authenticate, validate({ params: idParams }), asyncHandler(controller.archive));
projectsRoutes.post('/:id/unarchive', authenticate, validate({ params: idParams }), asyncHandler(controller.unarchive));
projectsRoutes.delete('/:id', authenticate, authorize('admin'), validate({ params: idParams }), asyncHandler(controller.remove));
projectsRoutes.post('/:id/members', authenticate, validate({ params: idParams, body: addMemberBody }), asyncHandler(controller.addMember));
projectsRoutes.delete('/:id/members/:userId', authenticate, validate({ params: memberParams }), asyncHandler(controller.removeMember));
