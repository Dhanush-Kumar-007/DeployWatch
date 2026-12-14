import type { Request, Response } from 'express';
import type {
  IncidentSeverity,
  IncidentStatus,
} from '../../common/constants/enums';
import { AppError } from '../../common/errors/AppError';
import { sendSuccess } from '../../common/utils/apiResponse';
import { buildMeta, parsePagination } from '../../common/utils/pagination';
import type { AccessUser } from '../projects/projects.service';
import * as incidentsService from './incidents.service';

function requireUser(request: Request): AccessUser {
  if (!request.user) {
    throw AppError.unauthenticated();
  }
  return request.user;
}

export async function create(request: Request, response: Response): Promise<void> {
  const incident = await incidentsService.createIncident(
    requireUser(request),
    request.body,
  );
  sendSuccess(response, { incident }, 201);
}

export async function list(request: Request, response: Response): Promise<void> {
  const query = request.validatedQuery as {
    page: number;
    limit: number;
    projectId?: string;
    severity?: IncidentSeverity;
    status?: IncidentStatus;
    deploymentId?: string;
    assigneeId?: string;
  };
  const pagination = parsePagination(query);
  const result = await incidentsService.listIncidents(requireUser(request), {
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
  const incident = await incidentsService.getIncident(
    requireUser(request),
    request.params.id as string,
  );
  sendSuccess(response, { incident });
}

export async function update(request: Request, response: Response): Promise<void> {
  const incident = await incidentsService.updateIncident(
    requireUser(request),
    request.params.id as string,
    request.body,
  );
  sendSuccess(response, { incident });
}

export async function updateStatus(
  request: Request,
  response: Response,
): Promise<void> {
  const incident = await incidentsService.updateIncidentStatus(
    requireUser(request),
    request.params.id as string,
    request.body,
  );
  sendSuccess(response, { incident });
}

export async function addUpdate(
  request: Request,
  response: Response,
): Promise<void> {
  const incident = await incidentsService.addIncidentUpdate(
    requireUser(request),
    request.params.id as string,
    request.body,
  );
  sendSuccess(response, { incident }, 201);
}

export async function remove(request: Request, response: Response): Promise<void> {
  await incidentsService.deleteIncident(
    requireUser(request),
    request.params.id as string,
  );
  sendSuccess(response, { message: 'Incident deleted' });
}
