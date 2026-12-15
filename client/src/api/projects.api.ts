import type { ApiSuccess, PaginationMeta } from '@/types/api.types';
import type {
  CreateProjectInput,
  ProjectDetail,
  ProjectListItem,
  UpdateProjectInput,
} from '@/types/project.types';
import { axiosInstance } from './axiosInstance';

export async function listProjects(params: {
  page?: number;
  limit?: number;
  search?: string;
  archived?: 'true' | 'false' | 'all';
}): Promise<{ items: ProjectListItem[]; meta: PaginationMeta }> {
  const res = await axiosInstance.get<ApiSuccess<ProjectListItem[]>>('/projects', {
    params,
  });
  return {
    items: res.data.data,
    meta: res.data.meta ?? { page: 1, limit: 10, total: res.data.data.length, totalPages: 1 },
  };
}

export async function getProject(id: string): Promise<ProjectDetail> {
  const res = await axiosInstance.get<ApiSuccess<{ project: ProjectDetail }>>(
    `/projects/${id}`,
  );
  return res.data.data.project;
}

export async function createProject(input: CreateProjectInput): Promise<ProjectDetail> {
  const res = await axiosInstance.post<ApiSuccess<{ project: ProjectDetail }>>(
    '/projects',
    input,
  );
  return res.data.data.project;
}

export async function updateProject(
  id: string,
  input: UpdateProjectInput,
): Promise<ProjectDetail> {
  const res = await axiosInstance.patch<ApiSuccess<{ project: ProjectDetail }>>(
    `/projects/${id}`,
    input,
  );
  return res.data.data.project;
}

export async function archiveProject(id: string): Promise<ProjectDetail> {
  const res = await axiosInstance.post<ApiSuccess<{ project: ProjectDetail }>>(
    `/projects/${id}/archive`,
  );
  return res.data.data.project;
}

export async function unarchiveProject(id: string): Promise<ProjectDetail> {
  const res = await axiosInstance.post<ApiSuccess<{ project: ProjectDetail }>>(
    `/projects/${id}/unarchive`,
  );
  return res.data.data.project;
}

export async function deleteProject(id: string): Promise<void> {
  await axiosInstance.delete(`/projects/${id}`);
}

export async function addProjectMember(
  id: string,
  userId: string,
): Promise<ProjectDetail> {
  const res = await axiosInstance.post<ApiSuccess<{ project: ProjectDetail }>>(
    `/projects/${id}/members`,
    { userId },
  );
  return res.data.data.project;
}

export async function removeProjectMember(
  id: string,
  userId: string,
): Promise<ProjectDetail> {
  const res = await axiosInstance.delete<ApiSuccess<{ project: ProjectDetail }>>(
    `/projects/${id}/members/${userId}`,
  );
  return res.data.data.project;
}
