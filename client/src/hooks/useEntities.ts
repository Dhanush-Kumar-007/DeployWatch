import * as activityApi from '@/api/activity.api';
import * as analyticsApi from '@/api/analytics.api';
import * as dashboardApi from '@/api/dashboard.api';
import * as deploymentsApi from '@/api/deployments.api';
import * as incidentsApi from '@/api/incidents.api';
import * as projectsApi from '@/api/projects.api';
import * as usersApi from '@/api/users.api';
import type { ActivityAction, ActivityEntityType } from '@/types/activity.types';
import type { AnalyticsDays } from '@/types/analytics.types';
import type { DeploymentStatus, Environment } from '@/types/deployment.types';
import type { IncidentSeverity, IncidentStatus } from '@/types/incident.types';
import type { Role } from '@/types/user.types';
import { useFetch } from './useFetch';

export function useDashboard() {
  return useFetch(() => dashboardApi.getDashboardSummary(), []);
}

export function useAnalytics(params: { projectId?: string; days: AnalyticsDays }) {
  return useFetch(
    () => analyticsApi.getAnalyticsOverview(params),
    [params.projectId, params.days],
  );
}

export function useProjects(
  params: {
    page?: number;
    limit?: number;
    search?: string;
    archived?: 'true' | 'false' | 'all';
  },
  enabled = true,
) {
  return useFetch(
    () => projectsApi.listProjects(params),
    [params.page, params.limit, params.search, params.archived],
    enabled,
  );
}

export function useProject(id: string | undefined) {
  return useFetch(() => projectsApi.getProject(id ?? ''), [id], Boolean(id));
}

export function useDeployments(params: {
  page?: number;
  limit?: number;
  projectId?: string;
  environment?: Environment;
  status?: DeploymentStatus;
  sortBy?: 'startedAt' | 'createdAt' | 'updatedAt' | 'version' | 'status' | 'environment';
  sortOrder?: 'asc' | 'desc';
}) {
  return useFetch(
    () => deploymentsApi.listDeployments(params),
    [
      params.page,
      params.limit,
      params.projectId,
      params.environment,
      params.status,
      params.sortBy,
      params.sortOrder,
    ],
  );
}

export function useIncidents(params: {
  page?: number;
  limit?: number;
  projectId?: string;
  severity?: IncidentSeverity;
  status?: IncidentStatus;
  deploymentId?: string;
  assigneeId?: string;
  sortBy?: 'createdAt' | 'updatedAt' | 'severity' | 'status' | 'resolvedAt';
  sortOrder?: 'asc' | 'desc';
}) {
  return useFetch(
    () => incidentsApi.listIncidents(params),
    [
      params.page,
      params.limit,
      params.projectId,
      params.severity,
      params.status,
      params.deploymentId,
      params.assigneeId,
      params.sortBy,
      params.sortOrder,
    ],
  );
}

export function useActivity(params: {
  page?: number;
  limit?: number;
  projectId?: string;
  entityType?: ActivityEntityType;
  action?: ActivityAction;
}) {
  return useFetch(
    () => activityApi.listActivity(params),
    [params.page, params.limit, params.projectId, params.entityType, params.action],
  );
}

export function useUsers(params: {
  page?: number;
  limit?: number;
  role?: Role;
  search?: string;
}) {
  return useFetch(
    () => usersApi.listUsers(params),
    [params.page, params.limit, params.role, params.search],
  );
}
