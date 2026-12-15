import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { StatCard } from '@/components/common/StatCard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAnalytics, useProjects } from '@/hooks/useEntities';
import { formatMttr, formatShortDate } from '@/lib/formatters';
import type { AnalyticsDays } from '@/types/analytics.types';

export default function AnalyticsPage() {
  const [days, setDays] = useState<AnalyticsDays>(30);
  const [projectId, setProjectId] = useState<string>('all');

  const projectsQuery = useProjects({ limit: 50, archived: 'all' });
  const projects = projectsQuery.data?.items ?? [];

  const { data, loading, error, reload } = useAnalytics({
    days,
    projectId: projectId !== 'all' ? projectId : undefined,
  });

  const severityChartData = data
    ? Object.entries(data.incidents.bySeverity).map(([severity, count]) => ({
        severity,
        count,
      }))
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
          <p className="text-sm text-muted-foreground">
            Deployment frequency, success rate, and incident MTTR trends.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={projectId} onValueChange={setProjectId}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="All projects" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All projects</SelectItem>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.key} — {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={String(days)}
            onValueChange={(val) => setDays(Number(val) as AnalyticsDays)}
          >
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Last 7 days</SelectItem>
              <SelectItem value="30">Last 30 days</SelectItem>
              <SelectItem value="90">Last 90 days</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data ? (
        <EmptyState
          title="No analytics data"
          description="No metrics available for the selected range."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Total Deployments"
              value={data.deploymentSummary.total}
            />
            <StatCard
              title="Success Rate"
              value={
                data.deploymentSummary.successRate !== null
                  ? `${data.deploymentSummary.successRate}%`
                  : '—'
              }
            />
            <StatCard
              title="Mean Time to Resolve"
              value={formatMttr(data.incidents.mttrMinutes)}
            />
            <StatCard
              title="Open Incidents Now"
              value={data.incidents.openNow}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Deployment Frequency ({days}d)
              </CardTitle>
            </CardHeader>
            <CardContent className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.deploymentFrequency}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(val: string) => formatShortDate(val)}
                    fontSize={12}
                  />
                  <YAxis allowDecimals={false} fontSize={12} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="success" stackId="a" fill="#10b981" name="Success" />
                  <Bar dataKey="failed" stackId="a" fill="#ef4444" name="Failed" />
                  <Bar
                    dataKey="rolledBack"
                    stackId="a"
                    fill="#f59e0b"
                    name="Rolled Back"
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Deployments by Environment
                </CardTitle>
              </CardHeader>
              <CardContent className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.deploymentsByEnvironment}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="environment" fontSize={12} />
                    <YAxis allowDecimals={false} fontSize={12} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="success" fill="#10b981" name="Success" />
                    <Bar dataKey="failed" fill="#ef4444" name="Failed" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Incidents by Severity ({days}d)
                </CardTitle>
              </CardHeader>
              <CardContent className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={severityChartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="severity" fontSize={12} />
                    <YAxis allowDecimals={false} fontSize={12} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#6366f1" name="Incidents" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
