import type {
  ActivityAction,
  ActivityEntityType,
  ActivityItem,
} from '@/types/activity.types';
import type { ApiSuccess, PaginationMeta } from '@/types/api.types';
import { axiosInstance } from './axiosInstance';

export async function listActivity(params: {
  page?: number;
  limit?: number;
  projectId?: string;
  entityType?: ActivityEntityType;
  action?: ActivityAction;
}): Promise<{ items: ActivityItem[]; meta: PaginationMeta }> {
  const res = await axiosInstance.get<ApiSuccess<ActivityItem[]>>('/activity', {
    params,
  });
  return {
    items: res.data.data,
    meta: res.data.meta ?? { page: 1, limit: 10, total: res.data.data.length, totalPages: 1 },
  };
}
