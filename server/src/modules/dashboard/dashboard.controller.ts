import type { Request, Response } from 'express';
import { AppError } from '../../common/errors/AppError';
import { sendSuccess } from '../../common/utils/apiResponse';
import { getDashboardSummary } from './dashboard.service';

export async function summary(request: Request, response: Response): Promise<void> {
  if (!request.user) {
    throw AppError.unauthenticated();
  }
  const data = await getDashboardSummary(request.user);
  sendSuccess(response, data);
}
