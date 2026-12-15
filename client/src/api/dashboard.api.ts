import type { ApiSuccess } from '@/types/api.types';
import type { DashboardSummary } from '@/types/dashboard.types';
import { axiosInstance } from './axiosInstance';

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const res = await axiosInstance.get<ApiSuccess<DashboardSummary>>(
    '/dashboard/summary',
  );
  return res.data.data;
}
