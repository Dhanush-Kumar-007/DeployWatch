import type { ApiSuccess, PaginationMeta } from '@/types/api.types';
import type {
  CreateDeploymentInput,
  Deployment,
  DeploymentStatus,
  Environment,
  UpdateDeploymentInput,
} from '@/types/deployment.types';
import { axiosInstance } from './axiosInstance';

export async function listDeployments(params: {
  page?: number;
  limit?: number;
  projectId?: string;
  environment?: Environment;
  status?: DeploymentStatus;
  sortBy?: 'startedAt' | 'createdAt' | 'updatedAt' | 'version' | 'status' | 'environment';
  sortOrder?: 'asc' | 'desc';
}): Promise<{ items: Deployment[]; meta: PaginationMeta }> {
  const res = await axiosInstance.get<ApiSuccess<Deployment[]>>('/deployments', {
    params,
  });
  return {
    items: res.data.data,
    meta: res.data.meta ?? { page: 1, limit: 10, total: res.data.data.length, totalPages: 1 },
  };
}

export async function getDeployment(id: string): Promise<Deployment> {
  const res = await axiosInstance.get<ApiSuccess<{ deployment: Deployment }>>(
    `/deployments/${id}`,
  );
  return res.data.data.deployment;
}

export async function createDeployment(
  input: CreateDeploymentInput,
): Promise<Deployment> {
  const res = await axiosInstance.post<ApiSuccess<{ deployment: Deployment }>>(
    '/deployments',
    input,
  );
  return res.data.data.deployment;
}

export async function updateDeployment(
  id: string,
  input: UpdateDeploymentInput,
): Promise<Deployment> {
  const res = await axiosInstance.patch<ApiSuccess<{ deployment: Deployment }>>(
    `/deployments/${id}`,
    input,
  );
  return res.data.data.deployment;
}

export async function updateDeploymentStatus(
  id: string,
  status: DeploymentStatus,
): Promise<Deployment> {
  const res = await axiosInstance.patch<ApiSuccess<{ deployment: Deployment }>>(
    `/deployments/${id}/status`,
    { status },
  );
  return res.data.data.deployment;
}

export async function deleteDeployment(id: string): Promise<void> {
  await axiosInstance.delete(`/deployments/${id}`);
}
