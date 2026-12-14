import type { Request, Response } from 'express';
import type {
  ActivityAction,
  ActivityEntityType,
} from '../../common/constants/enums';
import { sendSuccess } from '../../common/utils/apiResponse';
import { buildMeta, parsePagination } from '../../common/utils/pagination';
import { AppError } from '../../common/errors/AppError';
import { listActivity } from './activity.service';

export async function list(request: Request, response: Response): Promise<void> {
  if (!request.user) throw AppError.unauthenticated();
  const query = request.validatedQuery as {
    page: number;
    limit: number;
    projectId?: string;
    entityType?: ActivityEntityType;
    action?: ActivityAction;
  };
  const pagination = parsePagination(query);
  const result = await listActivity({ user: request.user, ...query, page: pagination.page, limit: pagination.limit });
  sendSuccess(response, result.items, 200, buildMeta(result.total, pagination.page, pagination.limit));
}
