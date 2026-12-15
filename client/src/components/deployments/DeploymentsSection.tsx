import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { extractApiError } from '@/api/axiosInstance';
import * as deploymentsApi from '@/api/deployments.api';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { Pagination } from '@/components/common/Pagination';
import { StatusBadge } from '@/components/common/StatusBadge';
import { DeploymentFormDialog } from '@/components/deployments/DeploymentFormDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAuth } from '@/context/AuthContext';
import { useDeployments, useProjects } from '@/hooks/useEntities';
import { formatDateTime, formatDurationSeconds } from '@/lib/formatters';
import { DEPLOYMENT_TRANSITIONS } from '@/lib/transitions';
import type { DeploymentStatus, Environment } from '@/types/deployment.types';

export function DeploymentsSection({
  fixedProjectId,
  projectArchived = false,
}: {
  fixedProjectId?: string;
  projectArchived?: boolean;
}) {
  const { canWrite, isAdmin } = useAuth();
  const [page, setPage] = useState(1);
  const [projectFilter, setProjectFilter] = useState(fixedProjectId ?? 'all');
  const [envFilter, setEnvFilter] = useState<Environment | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<DeploymentStatus | 'all'>('all');
  const [sortBy, setSortBy] = useState<'startedAt' | 'createdAt' | 'version' | 'status'>('startedAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const projectsQuery = useProjects({ limit: 50, archived: 'false' }, !fixedProjectId);
  const activeProjects = projectsQuery.data?.items ?? [];
  const projectKeyMap = new Map(activeProjects.map((p) => [p.id, p.key]));

  const { data, loading, error, reload } = useDeployments({
    page,
    limit: 10,
    projectId: fixedProjectId ?? (projectFilter !== 'all' ? projectFilter : undefined),
    environment: envFilter !== 'all' ? envFilter : undefined,
    status: statusFilter !== 'all' ? statusFilter : undefined,
    sortBy,
    sortOrder,
  });

  async function handleStatusChange(id: string, nextStatus: DeploymentStatus) {
    setBusyId(id);
    try {
      await deploymentsApi.updateDeploymentStatus(id, nextStatus);
      toast.success(`Status updated to ${nextStatus}`);
      reload();
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete() {
    if (!deleteId) return;
    setBusyId(deleteId);
    try {
      await deploymentsApi.deleteDeployment(deleteId);
      toast.success('Deployment deleted');
      setDeleteId(null);
      reload();
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {!fixedProjectId ? (
            <Select
              value={projectFilter}
              onValueChange={(val) => {
                setProjectFilter(val);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All projects" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All projects</SelectItem>
                {activeProjects.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.key} — {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

          <Select
            value={envFilter}
            onValueChange={(val) => {
              setEnvFilter(val as Environment | 'all');
              setPage(1);
            }}
          >
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Environment" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All envs</SelectItem>
              <SelectItem value="development">development</SelectItem>
              <SelectItem value="staging">staging</SelectItem>
              <SelectItem value="production">production</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={statusFilter}
            onValueChange={(val) => {
              setStatusFilter(val as DeploymentStatus | 'all');
              setPage(1);
            }}
          >
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="pending">pending</SelectItem>
              <SelectItem value="in_progress">in_progress</SelectItem>
              <SelectItem value="success">success</SelectItem>
              <SelectItem value="failed">failed</SelectItem>
              <SelectItem value="rolled_back">rolled_back</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={`${sortBy}:${sortOrder}`}
            onValueChange={(val) => {
              const [field, order] = val.split(':') as [
                'startedAt' | 'createdAt' | 'version' | 'status',
                'asc' | 'desc',
              ];
              setSortBy(field);
              setSortOrder(order);
            }}
          >
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="startedAt:desc">Newest first</SelectItem>
              <SelectItem value="startedAt:asc">Oldest first</SelectItem>
              <SelectItem value="version:asc">Version A–Z</SelectItem>
              <SelectItem value="status:asc">Status A–Z</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {canWrite && !projectArchived ? (
          <Button
            type="button"
            size="sm"
            disabled={!fixedProjectId && activeProjects.length === 0}
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="h-4 w-4" />
            New deployment
          </Button>
        ) : null}
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No deployments found"
          description="No deployments match the current filters."
          action={
            canWrite && !projectArchived && (fixedProjectId || activeProjects.length > 0) ? (
              <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                New deployment
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-md border bg-background">
            <Table>
              <TableHeader>
                <TableRow>
                  {!fixedProjectId ? <TableHead>Project</TableHead> : null}
                  <TableHead>Environment</TableHead>
                  <TableHead>Version</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Triggered By</TableHead>
                  <TableHead>Started</TableHead>
                  <TableHead>Duration</TableHead>
                  {canWrite && !projectArchived ? (
                    <TableHead className="text-right">Actions</TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((dep) => {
                  const nextStatuses = DEPLOYMENT_TRANSITIONS[dep.status];
                  return (
                    <TableRow key={dep.id}>
                      {!fixedProjectId ? (
                        <TableCell>
                          <Badge variant="outline">
                            {projectKeyMap.get(dep.projectId) ?? dep.projectId.slice(-6)}
                          </Badge>
                        </TableCell>
                      ) : null}
                      <TableCell className="capitalize">{dep.environment}</TableCell>
                      <TableCell className="font-mono text-xs">{dep.version}</TableCell>
                      <TableCell className="font-mono text-xs">{dep.branch}</TableCell>
                      <TableCell>
                        <StatusBadge status={dep.status} />
                      </TableCell>
                      <TableCell className="text-sm">
                        {dep.triggeredBy?.name ?? '—'}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDateTime(dep.startedAt)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDurationSeconds(dep.durationSeconds)}
                      </TableCell>
                      {canWrite && !projectArchived ? (
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            {nextStatuses.length > 0 ? (
                              <Select
                                value=""
                                disabled={busyId === dep.id}
                                onValueChange={(val) =>
                                  void handleStatusChange(
                                    dep.id,
                                    val as DeploymentStatus,
                                  )
                                }
                              >
                                <SelectTrigger className="h-8 w-32 text-xs">
                                  <SelectValue placeholder="Transition..." />
                                </SelectTrigger>
                                <SelectContent>
                                  {nextStatuses.map((status) => (
                                    <SelectItem key={status} value={status}>
                                      {status}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            ) : null}
                            {isAdmin ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                disabled={busyId === dep.id}
                                onClick={() => setDeleteId(dep.id)}
                                aria-label="Delete deployment"
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            ) : null}
                          </div>
                        </TableCell>
                      ) : null}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <Pagination meta={data.meta} onPageChange={setPage} />
        </>
      )}

      <DeploymentFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        projects={activeProjects}
        fixedProjectId={fixedProjectId}
        onCreated={() => reload()}
      />

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => {
          if (!open) setDeleteId(null);
        }}
        title="Delete deployment"
        description="This permanently removes the deployment record."
        confirmLabel="Delete"
        destructive
        loading={Boolean(busyId)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
