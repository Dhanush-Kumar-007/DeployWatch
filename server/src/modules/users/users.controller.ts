import type { Request, Response } from 'express';
import { sendSuccess } from '../../common/utils/apiResponse';
import * as usersService from './users.service';

export async function listUsers(request: Request, response: Response): Promise<void> {
  const result = await usersService.listUsers(request.validatedQuery as {
    page: number;
    limit: number;
    role?: usersService.PublicUser['role'];
    search?: string;
  });
  sendSuccess(response, result.users, 200, result.meta);
}

export async function updateUserRole(
  request: Request,
  response: Response,
): Promise<void> {
  if (!request.user) {
    throw new Error('Authenticated user is required');
  }
  const id = request.params.id;
  if (typeof id !== 'string') {
    throw new Error('User id is required');
  }
  const user = await usersService.updateUserRole({
    id,
    role: request.body.role,
    requesterId: request.user.id,
  });
  sendSuccess(response, { user });
}
