import { Types } from 'mongoose';
import {
  ENVIRONMENTS,
  type DeploymentStatus,
  type Environment,
  type IncidentSeverity,
  type IncidentStatus,
} from '../../common/constants/enums';
// Documented cross-module exception: analytics aggregates Deployment and Incident models directly.
import { DeploymentModel } from '../deployments/deployment.model';
import { IncidentModel } from '../incidents/incident.model';
import {
  assertProjectAccess,
  getAccessibleProjectIds,
  type AccessUser,
} from '../projects/projects.service';

export interface DeploymentFrequencyPoint {
  date: string;
  total: number;
  success: number;
  failed: number;
  rolledBack: number;
}

export interface EnvironmentBreakdown {
  environment: Environment;
  total: number;
  success: number;
  failed: number;
}

export interface AnalyticsOverview {
  range: {
    days: 7 | 30 | 90;
    from: string;
    to: string;
  };
  deploymentFrequency: DeploymentFrequencyPoint[];
  deploymentSummary: {
    total: number;
    success: number;
    failed: number;
    rolledBack: number;
    inProgressOrPending: number;
    successRate: number | null;
  };
  deploymentsByEnvironment: EnvironmentBreakdown[];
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

function buildUtcDateRange(days: 7 | 30 | 90): {
  fromDate: Date;
  toDate: Date;
  dates: string[];
} {
  const now = new Date();
  const todayUtcMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  const dayMs = 86_400_000;
  const fromDate = new Date(todayUtcMs - (days - 1) * dayMs);
  const dates: string[] = [];
  for (let i = 0; i < days; i += 1) {
    dates.push(new Date(fromDate.getTime() + i * dayMs).toISOString().slice(0, 10));
  }
  return { fromDate, toDate: now, dates };
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function emptyOverview(
  days: 7 | 30 | 90,
  fromDate: Date,
  toDate: Date,
  dates: string[],
): AnalyticsOverview {
  return {
    range: {
      days,
      from: fromDate.toISOString(),
      to: toDate.toISOString(),
    },
    deploymentFrequency: dates.map((date) => ({
      date,
      total: 0,
      success: 0,
      failed: 0,
      rolledBack: 0,
    })),
    deploymentSummary: {
      total: 0,
      success: 0,
      failed: 0,
      rolledBack: 0,
      inProgressOrPending: 0,
      successRate: null,
    },
    deploymentsByEnvironment: ENVIRONMENTS.map((environment) => ({
      environment,
      total: 0,
      success: 0,
      failed: 0,
    })),
    incidents: {
      opened: 0,
      resolved: 0,
      openNow: 0,
      bySeverity: { low: 0, medium: 0, high: 0, critical: 0 },
      byStatus: { open: 0, investigating: 0, mitigated: 0, resolved: 0 },
      mttrMinutes: null,
      openedByDay: dates.map((date) => ({ date, count: 0 })),
    },
  };
}

export async function resolveProjectScopeMatch(
  user: AccessUser,
  projectId?: string,
): Promise<{ empty: boolean; match: Record<string, unknown> }> {
  if (projectId) {
    await assertProjectAccess(user, projectId, 'read');
    return { empty: false, match: { projectId: new Types.ObjectId(projectId) } };
  }
  const scope = await getAccessibleProjectIds(user);
  if (scope.all) {
    return { empty: false, match: {} };
  }
  if (scope.ids.length === 0) {
    return { empty: true, match: {} };
  }
  return { empty: false, match: { projectId: { $in: scope.ids } } };
}

export async function getAnalyticsOverview(
  user: AccessUser,
  input: { projectId?: string; days: 7 | 30 | 90 },
): Promise<AnalyticsOverview> {
  const { fromDate, toDate, dates } = buildUtcDateRange(input.days);
  const { empty, match: projectMatch } = await resolveProjectScopeMatch(
    user,
    input.projectId,
  );
  if (empty) {
    return emptyOverview(input.days, fromDate, toDate, dates);
  }

  const deploymentMatch = {
    ...projectMatch,
    startedAt: { $gte: fromDate, $lte: toDate },
  };
  const incidentRangeMatch = {
    ...projectMatch,
    createdAt: { $gte: fromDate, $lte: toDate },
  };
  const incidentResolvedMatch = {
    ...projectMatch,
    resolvedAt: { $gte: fromDate, $lte: toDate },
  };

  const [
    dailyDeployments,
    statusCounts,
    envCounts,
    dailyIncidents,
    severityCounts,
    incidentStatusCounts,
    openNowCount,
    resolvedStats,
  ] = await Promise.all([
    DeploymentModel.aggregate<{
      _id: string;
      total: number;
      success: number;
      failed: number;
      rolledBack: number;
    }>([
      { $match: deploymentMatch },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$startedAt',
              timezone: 'UTC',
            },
          },
          total: { $sum: 1 },
          success: { $sum: { $cond: [{ $eq: ['$status', 'success'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } },
          rolledBack: {
            $sum: { $cond: [{ $eq: ['$status', 'rolled_back'] }, 1, 0] },
          },
        },
      },
    ]),
    DeploymentModel.aggregate<{ _id: DeploymentStatus; count: number }>([
      { $match: deploymentMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    DeploymentModel.aggregate<{
      _id: Environment;
      total: number;
      success: number;
      failed: number;
    }>([
      { $match: deploymentMatch },
      {
        $group: {
          _id: '$environment',
          total: { $sum: 1 },
          success: { $sum: { $cond: [{ $eq: ['$status', 'success'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } },
        },
      },
    ]),
    IncidentModel.aggregate<{ _id: string; count: number }>([
      { $match: incidentRangeMatch },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$createdAt',
              timezone: 'UTC',
            },
          },
          count: { $sum: 1 },
        },
      },
    ]),
    IncidentModel.aggregate<{ _id: IncidentSeverity; count: number }>([
      { $match: incidentRangeMatch },
      { $group: { _id: '$severity', count: { $sum: 1 } } },
    ]),
    IncidentModel.aggregate<{ _id: IncidentStatus; count: number }>([
      { $match: incidentRangeMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    IncidentModel.countDocuments({
      ...projectMatch,
      status: { $ne: 'resolved' },
    }),
    IncidentModel.aggregate<{ _id: null; count: number; avgMs: number }>([
      { $match: incidentResolvedMatch },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          avgMs: { $avg: { $subtract: ['$resolvedAt', '$createdAt'] } },
        },
      },
    ]),
  ]);

  const dailyDepMap = new Map(dailyDeployments.map((item) => [item._id, item]));
  const deploymentFrequency: DeploymentFrequencyPoint[] = dates.map((date) => {
    const entry = dailyDepMap.get(date);
    return {
      date,
      total: entry?.total ?? 0,
      success: entry?.success ?? 0,
      failed: entry?.failed ?? 0,
      rolledBack: entry?.rolledBack ?? 0,
    };
  });

  const statusMap = new Map(statusCounts.map((item) => [item._id, item.count]));
  const pending = statusMap.get('pending') ?? 0;
  const inProgress = statusMap.get('in_progress') ?? 0;
  const success = statusMap.get('success') ?? 0;
  const failed = statusMap.get('failed') ?? 0;
  const rolledBack = statusMap.get('rolled_back') ?? 0;
  const totalDeployments = pending + inProgress + success + failed + rolledBack;
  const finishedDeployments = success + failed + rolledBack;
  const successRate =
    finishedDeployments > 0
      ? roundOneDecimal((success / finishedDeployments) * 100)
      : null;

  const envMap = new Map(envCounts.map((item) => [item._id, item]));
  const deploymentsByEnvironment: EnvironmentBreakdown[] = ENVIRONMENTS.map(
    (environment) => {
      const entry = envMap.get(environment);
      return {
        environment,
        total: entry?.total ?? 0,
        success: entry?.success ?? 0,
        failed: entry?.failed ?? 0,
      };
    },
  );

  const dailyIncMap = new Map(dailyIncidents.map((item) => [item._id, item.count]));
  const openedByDay = dates.map((date) => ({
    date,
    count: dailyIncMap.get(date) ?? 0,
  }));

  const sevMap = new Map(severityCounts.map((item) => [item._id, item.count]));
  const bySeverity: Record<IncidentSeverity, number> = {
    low: sevMap.get('low') ?? 0,
    medium: sevMap.get('medium') ?? 0,
    high: sevMap.get('high') ?? 0,
    critical: sevMap.get('critical') ?? 0,
  };

  const incStatusMap = new Map(
    incidentStatusCounts.map((item) => [item._id, item.count]),
  );
  const byStatus: Record<IncidentStatus, number> = {
    open: incStatusMap.get('open') ?? 0,
    investigating: incStatusMap.get('investigating') ?? 0,
    mitigated: incStatusMap.get('mitigated') ?? 0,
    resolved: incStatusMap.get('resolved') ?? 0,
  };

  const opened = byStatus.open + byStatus.investigating + byStatus.mitigated + byStatus.resolved;
  const resolvedEntry = resolvedStats[0];
  const resolved = resolvedEntry?.count ?? 0;
  const mttrMinutes =
    resolvedEntry && resolvedEntry.count > 0 && typeof resolvedEntry.avgMs === 'number'
      ? roundOneDecimal(resolvedEntry.avgMs / 60_000)
      : null;

  return {
    range: {
      days: input.days,
      from: fromDate.toISOString(),
      to: toDate.toISOString(),
    },
    deploymentFrequency,
    deploymentSummary: {
      total: totalDeployments,
      success,
      failed,
      rolledBack,
      inProgressOrPending: pending + inProgress,
      successRate,
    },
    deploymentsByEnvironment,
    incidents: {
      opened,
      resolved,
      openNow: openNowCount,
      bySeverity,
      byStatus,
      mttrMinutes,
      openedByDay,
    },
  };
}
