import {
  AlertTriangle,
  CheckCircle2,
  FolderGit2,
  Rocket,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatActivitySentence } from '@/components/activity/ActivitySection';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { SeverityBadge } from '@/components/common/SeverityBadge';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useDashboard } from '@/hooks/useEntities';
import { formatRelativeTime } from '@/lib/formatters';

export default function DashboardPage() {
  const { data, loading, error, reload } = useDashboard();

  if (loading) return <LoadingSkeleton rows={6} />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) {
    return (
      <EmptyState
        title="No dashboard data"
        description="Unable to load dashboard summary."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Overview of active projects, 30-day deployments, and open incidents.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Active Projects"
          value={data.totals.projects}
          icon={<FolderGit2 className="h-4 w-4 text-muted-foreground" />}
        />
        <StatCard
          title="Deployments (30d)"
          value={data.totals.deployments30d}
          icon={<Rocket className="h-4 w-4 text-muted-foreground" />}
        />
        <StatCard
          title="Open Incidents"
          value={data.totals.openIncidents}
          icon={<AlertTriangle className="h-4 w-4 text-muted-foreground" />}
        />
        <StatCard
          title="Success Rate (30d)"
          value={
            data.totals.successRate30d !== null
              ? `${data.totals.successRate30d}%`
              : '—'
          }
          icon={<CheckCircle2 className="h-4 w-4 text-muted-foreground" />}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Deployments by Status (30d)</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3 text-sm">
            {Object.entries(data.deploymentsByStatus).map(([status, count]) => (
              <div
                key={status}
                className="flex items-center gap-2 rounded-md border px-3 py-1.5"
              >
                <span className="capitalize text-muted-foreground">
                  {status.replace('_', ' ')}
                </span>
                <span className="font-semibold">{count}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Open Incidents by Severity</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3 text-sm">
            {Object.entries(data.openIncidentsBySeverity).map(([sev, count]) => (
              <div
                key={sev}
                className="flex items-center gap-2 rounded-md border px-3 py-1.5"
              >
                <span className="capitalize text-muted-foreground">{sev}</span>
                <span className="font-semibold">{count}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Recent Deployments</CardTitle>
            <Link to="/deployments" className="text-xs text-primary underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {data.recentDeployments.length === 0 ? (
              <p className="text-sm text-muted-foreground">No deployments yet.</p>
            ) : (
              <div className="divide-y">
                {data.recentDeployments.map((dep) => (
                  <Link
                    key={dep.id}
                    to={`/projects/${dep.projectId}`}
                    className="flex items-center justify-between gap-2 py-2.5 text-sm hover:bg-muted/40"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Badge variant="outline">{dep.projectKey}</Badge>
                      <span className="truncate font-medium">{dep.version}</span>
                      <span className="text-xs text-muted-foreground capitalize">
                        {dep.environment}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={dep.status} />
                      <span className="hidden text-xs text-muted-foreground sm:inline">
                        {formatRelativeTime(dep.startedAt)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Recent Incidents</CardTitle>
            <Link to="/incidents" className="text-xs text-primary underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {data.recentIncidents.length === 0 ? (
              <p className="text-sm text-muted-foreground">No incidents yet.</p>
            ) : (
              <div className="divide-y">
                {data.recentIncidents.map((inc) => (
                  <Link
                    key={inc.id}
                    to={`/projects/${inc.projectId}`}
                    className="flex items-center justify-between gap-2 py-2.5 text-sm hover:bg-muted/40"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Badge variant="outline">{inc.projectKey}</Badge>
                      <span className="truncate font-medium">{inc.title}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <SeverityBadge severity={inc.severity} />
                      <StatusBadge status={inc.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Recent Activity</CardTitle>
          <Link to="/activity" className="text-xs text-primary underline">
            View all
          </Link>
        </CardHeader>
        <CardContent>
          {data.recentActivity.length === 0 ? (
            <p className="text-sm text-muted-foreground">No activity recorded yet.</p>
          ) : (
            <div className="divide-y">
              {data.recentActivity.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                >
                  {item.projectId ? (
                    <Link
                      to={`/projects/${item.projectId}`}
                      className="hover:underline"
                    >
                      {formatActivitySentence(item)}
                    </Link>
                  ) : (
                    <span>{formatActivitySentence(item)}</span>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {formatRelativeTime(item.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
