import type { ApiSuccess, PaginationMeta } from '@/types/api.types';
import type {
  CreateIncidentInput,
  Incident,
  IncidentSeverity,
  IncidentStatus,
  UpdateIncidentInput,
} from '@/types/incident.types';
import { axiosInstance } from './axiosInstance';

export async function listIncidents(params: {
  page?: number;
  limit?: number;
  projectId?: string;
  severity?: IncidentSeverity;
  status?: IncidentStatus;
  deploymentId?: string;
  assigneeId?: string;
  sortBy?: 'createdAt' | 'updatedAt' | 'severity' | 'status' | 'resolvedAt';
  sortOrder?: 'asc' | 'desc';
}): Promise<{ items: Incident[]; meta: PaginationMeta }> {
  const res = await axiosInstance.get<ApiSuccess<Incident[]>>('/incidents', { params });
  return {
    items: res.data.data,
    meta: res.data.meta ?? { page: 1, limit: 10, total: res.data.data.length, totalPages: 1 },
  };
}

export async function getIncident(id: string): Promise<Incident> {
  const res = await axiosInstance.get<ApiSuccess<{ incident: Incident }>>(
    `/incidents/${id}`,
  );
  return res.data.data.incident;
}

export async function createIncident(input: CreateIncidentInput): Promise<Incident> {
  const res = await axiosInstance.post<ApiSuccess<{ incident: Incident }>>(
    '/incidents',
    input,
  );
  return res.data.data.incident;
}

export async function updateIncident(
  id: string,
  input: UpdateIncidentInput,
): Promise<Incident> {
  const res = await axiosInstance.patch<ApiSuccess<{ incident: Incident }>>(
    `/incidents/${id}`,
    input,
  );
  return res.data.data.incident;
}

export async function updateIncidentStatus(
  id: string,
  input: { status: IncidentStatus; message?: string },
): Promise<Incident> {
  const res = await axiosInstance.patch<ApiSuccess<{ incident: Incident }>>(
    `/incidents/${id}/status`,
    input,
  );
  return res.data.data.incident;
}

export async function addIncidentUpdate(
  id: string,
  input: { message: string; status?: IncidentStatus },
): Promise<Incident> {
  const res = await axiosInstance.post<ApiSuccess<{ incident: Incident }>>(
    `/incidents/${id}/updates`,
    input,
  );
  return res.data.data.incident;
}

export async function deleteIncident(id: string): Promise<void> {
  await axiosInstance.delete(`/incidents/${id}`);
}
