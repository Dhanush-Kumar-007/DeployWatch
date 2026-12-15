import type { ActivityItem } from './activity.types';
import type { DeploymentStatus, Environment } from './deployment.types';
import type { IncidentSeverity, IncidentStatus } from './incident.types';

export interface DashboardSummary {
  totals: {
    projects: number;
    deployments30d: number;
    openIncidents: number;
    successRate30d: number | null;
  };
  deploymentsByStatus: Record<DeploymentStatus, number>;
  openIncidentsBySeverity: Record<IncidentSeverity, number>;
  recentDeployments: Array<{
    id: string;
    projectId: string;
    projectKey: string;
    projectName: string;
    environment: Environment;
    version: string;
    status: DeploymentStatus;
    startedAt: string;
  }>;
  recentIncidents: Array<{
    id: string;
    projectId: string;
    projectKey: string;
    title: string;
    severity: IncidentSeverity;
    status: IncidentStatus;
    createdAt: string;
  }>;
  recentActivity: ActivityItem[];
}
