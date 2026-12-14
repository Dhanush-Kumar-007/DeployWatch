import type { Request, Response } from 'express';
import { AppError } from '../../common/errors/AppError';
import { sendSuccess } from '../../common/utils/apiResponse';
import { getAnalyticsOverview } from './analytics.service';

export async function overview(request: Request, response: Response): Promise<void> {
  if (!request.user) {
    throw AppError.unauthenticated();
  }
  const query = request.validatedQuery as {
    projectId?: string;
    days: '7' | '30' | '90';
  };
  const days = Number(query.days) as 7 | 30 | 90;
  const data = await getAnalyticsOverview(request.user, {
    projectId: query.projectId,
    days,
  });
  sendSuccess(response, data);
}
