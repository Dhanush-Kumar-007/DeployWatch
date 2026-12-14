import type { Request, Response } from 'express';
import { AppError } from '../../common/errors/AppError';
import { sendSuccess } from '../../common/utils/apiResponse';
import { buildMeta, parsePagination } from '../../common/utils/pagination';
import * as projectsService from './projects.service';

function user(request: Request): projectsService.AccessUser {
  if (!request.user) throw AppError.unauthenticated();
  return request.user;
}

export async function create(request: Request, response: Response): Promise<void> {
  const project = await projectsService.createProject(user(request), request.body);
  sendSuccess(response, { project }, 201);
}

export async function list(request: Request, response: Response): Promise<void> {
  const query = request.validatedQuery as { page: number; limit: number; search?: string; archived: 'true' | 'false' | 'all' };
  const pagination = parsePagination(query);
  const result = await projectsService.listProjects(user(request), { ...query, page: pagination.page, limit: pagination.limit });
  sendSuccess(response, result.items, 200, buildMeta(result.total, pagination.page, pagination.limit));
}

export async function detail(request: Request, response: Response): Promise<void> {
  const project = await projectsService.getProject(user(request), request.params.id as string);
  sendSuccess(response, { project });
}

export async function update(request: Request, response: Response): Promise<void> {
  const project = await projectsService.updateProject(user(request), request.params.id as string, request.body);
  sendSuccess(response, { project });
}

export async function archive(request: Request, response: Response): Promise<void> {
  const project = await projectsService.archiveProject(user(request), request.params.id as string);
  sendSuccess(response, { project });
}

export async function unarchive(request: Request, response: Response): Promise<void> {
  const project = await projectsService.unarchiveProject(user(request), request.params.id as string);
  sendSuccess(response, { project });
}

export async function remove(request: Request, response: Response): Promise<void> {
  await projectsService.deleteProject(user(request), request.params.id as string);
  sendSuccess(response, { message: 'Project deleted' });
}

export async function addMember(request: Request, response: Response): Promise<void> {
  const project = await projectsService.addMember(user(request), request.params.id as string, request.body.userId);
  sendSuccess(response, { project }, 201);
}

export async function removeMember(request: Request, response: Response): Promise<void> {
  const project = await projectsService.removeMember(user(request), request.params.id as string, request.params.userId as string);
  sendSuccess(response, { project });
}
