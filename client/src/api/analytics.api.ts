import type { AnalyticsDays, AnalyticsOverview } from '@/types/analytics.types';
import type { ApiSuccess } from '@/types/api.types';
import { axiosInstance } from './axiosInstance';

export async function getAnalyticsOverview(params: {
  projectId?: string;
  days?: AnalyticsDays;
}): Promise<AnalyticsOverview> {
  const res = await axiosInstance.get<ApiSuccess<AnalyticsOverview>>(
    '/analytics/overview',
    { params },
  );
  return res.data.data;
}
