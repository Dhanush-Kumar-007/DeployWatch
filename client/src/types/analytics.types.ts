import type { Environment } from './deployment.types';
import type { IncidentSeverity, IncidentStatus } from './incident.types';

export type AnalyticsDays = 7 | 30 | 90;

export interface AnalyticsOverview {
  range: {
    days: AnalyticsDays;
    from: string;
    to: string;
  };
  deploymentFrequency: Array<{
    date: string;
    total: number;
    success: number;
    failed: number;
    rolledBack: number;
  }>;
  deploymentSummary: {
    total: number;
    success: number;
    failed: number;
    rolledBack: number;
    inProgressOrPending: number;
    successRate: number | null;
  };
  deploymentsByEnvironment: Array<{
    environment: Environment;
    total: number;
    success: number;
    failed: number;
  }>;
  incidents: {
    opened: number;
    resolved: number;
    openNow: number;
    bySeverity: Record<IncidentSeverity, number>;
    byStatus: Record<IncidentStatus, number>;
    mttrMinutes: number | null;
    openedByDay: Array<{ date: string; count: number }>;
  };
}
