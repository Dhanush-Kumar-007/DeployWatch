import type {
  DeploymentStatus,
  Environment,
  IncidentSeverity,
  IncidentStatus,
} from '../../common/constants/enums';
import { listActivity } from '../activity/activity.service';
import {
  getAnalyticsOverview,
  resolveProjectScopeMatch,
} from '../analytics/analytics.service';
// Documented cross-module exception: dashboard aggregates recent items and counts directly.
import { DeploymentModel } from '../deployments/deployment.model';
import { IncidentModel } from '../incidents/incident.model';
import { ProjectModel } from '../projects/project.model';
import type { AccessUser } from '../projects/projects.service';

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
  recentActivity: Awaited<ReturnType<typeof listActivity>>['items'];
}

export async function getDashboardSummary(
  user: AccessUser,
): Promise<DashboardSummary> {
  const [{ empty, match: projectMatch }, analytics, activity] = await Promise.all([
    resolveProjectScopeMatch(user),
    getAnalyticsOverview(user, { days: 30 }),
    listActivity({ user, page: 1, limit: 8 }),
  ]);

  if (empty) {
    return {
      totals: {
        projects: 0,
        deployments30d: 0,
        openIncidents: 0,
        successRate30d: null,
      },
      deploymentsByStatus: {
        pending: 0,
        in_progress: 0,
        success: 0,
        failed: 0,
        rolled_back: 0,
      },
      openIncidentsBySeverity: {
        low: 0,
        medium: 0,
        high: 0,
        critical: 0,
      },
      recentDeployments: [],
      recentIncidents: [],
      recentActivity: [],
    };
  }

  const thirtyDaysFrom = new Date(analytics.range.from);
  const thirtyDaysTo = new Date(analytics.range.to);
  const projectFilter =
    'projectId' in projectMatch ? { _id: projectMatch.projectId } : {};

  const [
    projectsCount,
    statusBreakdown,
    openSeverityBreakdown,
    recentDeploymentDocs,
    recentIncidentDocs,
  ] = await Promise.all([
    ProjectModel.countDocuments({ ...projectFilter, isArchived: false }),
    DeploymentModel.aggregate<{ _id: DeploymentStatus; count: number }>([
      {
        $match: {
          ...projectMatch,
          startedAt: { $gte: thirtyDaysFrom, $lte: thirtyDaysTo },
        },
      },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    IncidentModel.aggregate<{ _id: IncidentSeverity; count: number }>([
      { $match: { ...projectMatch, status: { $ne: 'resolved' } } },
      { $group: { _id: '$severity', count: { $sum: 1 } } },
    ]),
    DeploymentModel.find(projectMatch)
      .sort({ startedAt: -1, createdAt: -1 })
      .limit(5),
    IncidentModel.find(projectMatch)
      .sort({ createdAt: -1 })
      .limit(5),
  ]);

  const projectIds = Array.from(
    new Set([
      ...recentDeploymentDocs.map((d) => d.projectId.toString()),
      ...recentIncidentDocs.map((i) => i.projectId.toString()),
    ]),
  );
  const projectDocs =
    projectIds.length > 0
      ? await ProjectModel.find({ _id: { $in: projectIds } }).select('key name')
      : [];
  const projectMap = new Map(
    projectDocs.map((p) => [p.id, { key: p.key, name: p.name }]),
  );

  const depStatusMap = new Map(statusBreakdown.map((s) => [s._id, s.count]));
  const openSevMap = new Map(openSeverityBreakdown.map((s) => [s._id, s.count]));

  return {
    totals: {
      projects: projectsCount,
      deployments30d: analytics.deploymentSummary.total,
      openIncidents: analytics.incidents.openNow,
      successRate30d: analytics.deploymentSummary.successRate,
    },
    deploymentsByStatus: {
      pending: depStatusMap.get('pending') ?? 0,
      in_progress: depStatusMap.get('in_progress') ?? 0,
      success: depStatusMap.get('success') ?? 0,
      failed: depStatusMap.get('failed') ?? 0,
      rolled_back: depStatusMap.get('rolled_back') ?? 0,
    },
    openIncidentsBySeverity: {
      low: openSevMap.get('low') ?? 0,
      medium: openSevMap.get('medium') ?? 0,
      high: openSevMap.get('high') ?? 0,
      critical: openSevMap.get('critical') ?? 0,
    },
    recentDeployments: recentDeploymentDocs.map((d) => {
      const proj = projectMap.get(d.projectId.toString());
      return {
        id: d.id,
        projectId: d.projectId.toString(),
        projectKey: proj?.key ?? '',
        projectName: proj?.name ?? '',
        environment: d.environment,
        version: d.version,
        status: d.status,
        startedAt: d.startedAt.toISOString(),
      };
    }),
    recentIncidents: recentIncidentDocs.map((i) => {
      const proj = projectMap.get(i.projectId.toString());
      return {
        id: i.id,
        projectId: i.projectId.toString(),
        projectKey: proj?.key ?? '',
        title: i.title,
        severity: i.severity,
        status: i.status,
        createdAt: i.createdAt?.toISOString() ?? '',
      };
    }),
    recentActivity: activity.items,
  };
}
