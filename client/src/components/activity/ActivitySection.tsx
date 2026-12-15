import { useState } from 'react';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { Pagination } from '@/components/common/Pagination';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useActivity, useProjects } from '@/hooks/useEntities';
import { formatDateTime, formatRelativeTime } from '@/lib/formatters';
import type {
  ActivityAction,
  ActivityEntityType,
  ActivityItem,
} from '@/types/activity.types';

export function formatActivitySentence(item: ActivityItem): string {
  const actor = item.actor?.name ?? 'System';
  const meta = item.metadata ?? {};
  switch (item.action) {
    case 'user.role_changed':
      return `${actor} changed a user role from ${String(meta.from ?? '?')} to ${String(meta.to ?? '?')}`;
    case 'project.created':
      return `${actor} created project ${String(meta.key ?? '')}`.trim();
    case 'project.updated':
      return `${actor} updated project settings`;
    case 'project.archived':
      return `${actor} archived the project`;
    case 'project.deleted':
      return `${actor} deleted project ${String(meta.key ?? '')}`.trim();
    case 'project.member_added':
      return `${actor} added a member to the project`;
    case 'project.member_removed':
      return `${actor} removed a member from the project`;
    case 'deployment.created':
      return `${actor} triggered ${String(meta.environment ?? '')} deployment ${String(meta.version ?? '')}`.trim();
    case 'deployment.updated':
      return `${actor} updated a deployment`;
    case 'deployment.status_changed':
      return `${actor} moved deployment from ${String(meta.from ?? '?')} to ${String(meta.to ?? '?')}`;
    case 'deployment.deleted':
      return `${actor} deleted deployment ${String(meta.version ?? '')}`.trim();
    case 'incident.created':
      return `${actor} reported ${String(meta.severity ?? '')} incident "${String(meta.title ?? '')}"`;
    case 'incident.updated':
      return `${actor} updated an incident`;
    case 'incident.status_changed':
      return `${actor} moved incident from ${String(meta.from ?? '?')} to ${String(meta.to ?? '?')}`;
    case 'incident.update_added':
      return `${actor} posted an incident timeline update`;
    case 'incident.deleted':
      return `${actor} deleted incident "${String(meta.title ?? '')}"`;
    default:
      return `${actor} performed ${item.action}`;
  }
}

export function ActivitySection({ fixedProjectId }: { fixedProjectId?: string }) {
  const [page, setPage] = useState(1);
  const [projectFilter, setProjectFilter] = useState(fixedProjectId ?? 'all');
  const [entityType, setEntityType] = useState<ActivityEntityType | 'all'>('all');
  const [action, setAction] = useState<ActivityAction | 'all'>('all');

  const projectsQuery = useProjects({ limit: 50, archived: 'all' }, !fixedProjectId);
  const projects = projectsQuery.data?.items ?? [];

  const { data, loading, error, reload } = useActivity({
    page,
    limit: 15,
    projectId: fixedProjectId ?? (projectFilter !== 'all' ? projectFilter : undefined),
    entityType: entityType !== 'all' ? entityType : undefined,
    action: action !== 'all' ? action : undefined,
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {!fixedProjectId ? (
          <Select
            value={projectFilter}
            onValueChange={(val) => {
              setProjectFilter(val);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-44">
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
        ) : null}

        <Select
          value={entityType}
          onValueChange={(val) => {
            setEntityType(val as ActivityEntityType | 'all');
            setPage(1);
          }}
        >
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Entity type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All entities</SelectItem>
            <SelectItem value="project">project</SelectItem>
            <SelectItem value="deployment">deployment</SelectItem>
            <SelectItem value="incident">incident</SelectItem>
            <SelectItem value="user">user</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={action}
          onValueChange={(val) => {
            setAction(val as ActivityAction | 'all');
            setPage(1);
          }}
        >
          <SelectTrigger className="w-52">
            <SelectValue placeholder="Action" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All actions</SelectItem>
            <SelectItem value="project.created">project.created</SelectItem>
            <SelectItem value="project.updated">project.updated</SelectItem>
            <SelectItem value="project.archived">project.archived</SelectItem>
            <SelectItem value="project.deleted">project.deleted</SelectItem>
            <SelectItem value="deployment.created">deployment.created</SelectItem>
            <SelectItem value="deployment.status_changed">deployment.status_changed</SelectItem>
            <SelectItem value="incident.created">incident.created</SelectItem>
            <SelectItem value="incident.status_changed">incident.status_changed</SelectItem>
            <SelectItem value="incident.update_added">incident.update_added</SelectItem>
            <SelectItem value="user.role_changed">user.role_changed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No activity logs"
          description="Events will appear here as actions occur."
        />
      ) : (
        <>
          <div className="divide-y rounded-md border bg-background">
            {data.items.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
              >
                <div className="space-y-1">
                  <p>{formatActivitySentence(item)}</p>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="outline" className="text-[11px]">
                      {item.action}
                    </Badge>
                    <span>{formatDateTime(item.createdAt)}</span>
                  </div>
                </div>
                <span className="text-xs text-muted-foreground">
                  {formatRelativeTime(item.createdAt)}
                </span>
              </div>
            ))}
          </div>
          <Pagination meta={data.meta} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
