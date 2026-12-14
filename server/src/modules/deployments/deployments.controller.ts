import type { Request, Response } from 'express';
import type {
  DeploymentStatus,
  Environment,
} from '../../common/constants/enums';
import { AppError } from '../../common/errors/AppError';
import { sendSuccess } from '../../common/utils/apiResponse';
import { buildMeta, parsePagination } from '../../common/utils/pagination';
import type { AccessUser } from '../projects/projects.service';
import * as deploymentsService from './deployments.service';

function requireUser(request: Request): AccessUser {
  if (!request.user) {
    throw AppError.unauthenticated();
  }
  return request.user;
}

export async function create(request: Request, response: Response): Promise<void> {
  const deployment = await deploymentsService.createDeployment(
    requireUser(request),
    request.body,
  );
  sendSuccess(response, { deployment }, 201);
}

export async function list(request: Request, response: Response): Promise<void> {
  const query = request.validatedQuery as {
    page: number;
    limit: number;
    projectId?: string;
    environment?: Environment;
    status?: DeploymentStatus;
  };
  const pagination = parsePagination(query);
  const result = await deploymentsService.listDeployments(requireUser(request), {
    ...query,
    page: pagination.page,
    limit: pagination.limit,
  });
  sendSuccess(
    response,
    result.items,
    200,
    buildMeta(result.total, pagination.page, pagination.limit),
  );
}

export async function detail(request: Request, response: Response): Promise<void> {
  const deployment = await deploymentsService.getDeployment(
    requireUser(request),
    request.params.id as string,
  );
  sendSuccess(response, { deployment });
}

export async function update(request: Request, response: Response): Promise<void> {
  const deployment = await deploymentsService.updateDeployment(
    requireUser(request),
    request.params.id as string,
    request.body,
  );
  sendSuccess(response, { deployment });
}

export async function updateStatus(
  request: Request,
  response: Response,
): Promise<void> {
  const deployment = await deploymentsService.updateDeploymentStatus(
    requireUser(request),
    request.params.id as string,
    request.body.status,
  );
  sendSuccess(response, { deployment });
}

export async function remove(request: Request, response: Response): Promise<void> {
  await deploymentsService.deleteDeployment(
    requireUser(request),
    request.params.id as string,
  );
  sendSuccess(response, { message: 'Deployment deleted' });
}
