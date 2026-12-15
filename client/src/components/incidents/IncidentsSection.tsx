import { useState } from 'react';
import { Eye, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { extractApiError } from '@/api/axiosInstance';
import * as incidentsApi from '@/api/incidents.api';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { Pagination } from '@/components/common/Pagination';
import { SeverityBadge } from '@/components/common/SeverityBadge';
import { StatusBadge } from '@/components/common/StatusBadge';
import { IncidentDetailDialog } from '@/components/incidents/IncidentDetailDialog';
import { IncidentFormDialog } from '@/components/incidents/IncidentFormDialog';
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
import { useIncidents, useProjects } from '@/hooks/useEntities';
import { formatDateTime } from '@/lib/formatters';
import type {
  Incident,
  IncidentSeverity,
  IncidentStatus,
} from '@/types/incident.types';

export function IncidentsSection({
  fixedProjectId,
  projectArchived = false,
}: {
  fixedProjectId?: string;
  projectArchived?: boolean;
}) {
  const { canWrite, isAdmin } = useAuth();
  const [page, setPage] = useState(1);
  const [projectFilter, setProjectFilter] = useState(fixedProjectId ?? 'all');
  const [severityFilter, setSeverityFilter] = useState<IncidentSeverity | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<IncidentStatus | 'all'>('all');
  const [sortBy, setSortBy] = useState<'createdAt' | 'severity' | 'status'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const projectsQuery = useProjects({ limit: 50, archived: 'false' }, !fixedProjectId);
  const activeProjects = projectsQuery.data?.items ?? [];
  const projectKeyMap = new Map(activeProjects.map((p) => [p.id, p.key]));

  const { data, loading, error, reload } = useIncidents({
    page,
    limit: 10,
    projectId: fixedProjectId ?? (projectFilter !== 'all' ? projectFilter : undefined),
    severity: severityFilter !== 'all' ? severityFilter : undefined,
    status: statusFilter !== 'all' ? statusFilter : undefined,
    sortBy,
    sortOrder,
  });

  async function handleDelete() {
    if (!deleteId) return;
    setDeleting(true);
    try {
      await incidentsApi.deleteIncident(deleteId);
      toast.success('Incident deleted');
      setDeleteId(null);
      reload();
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setDeleting(false);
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
            value={severityFilter}
            onValueChange={(val) => {
              setSeverityFilter(val as IncidentSeverity | 'all');
              setPage(1);
            }}
          >
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Severity" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All severities</SelectItem>
              <SelectItem value="low">low</SelectItem>
              <SelectItem value="medium">medium</SelectItem>
              <SelectItem value="high">high</SelectItem>
              <SelectItem value="critical">critical</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={statusFilter}
            onValueChange={(val) => {
              setStatusFilter(val as IncidentStatus | 'all');
              setPage(1);
            }}
          >
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="open">open</SelectItem>
              <SelectItem value="investigating">investigating</SelectItem>
              <SelectItem value="mitigated">mitigated</SelectItem>
              <SelectItem value="resolved">resolved</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={`${sortBy}:${sortOrder}`}
            onValueChange={(val) => {
              const [field, order] = val.split(':') as [
                'createdAt' | 'severity' | 'status',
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
              <SelectItem value="createdAt:desc">Newest first</SelectItem>
              <SelectItem value="createdAt:asc">Oldest first</SelectItem>
              <SelectItem value="severity:desc">Severity</SelectItem>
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
            New incident
          </Button>
        ) : null}
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No incidents found"
          description="No incidents match the current filters."
          action={
            canWrite && !projectArchived && (fixedProjectId || activeProjects.length > 0) ? (
              <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                Report incident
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
                  <TableHead>Title</TableHead>
                  {!fixedProjectId ? <TableHead>Project</TableHead> : null}
                  <TableHead>Severity</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Reported By</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((inc) => (
                  <TableRow key={inc.id}>
                    <TableCell className="font-medium">{inc.title}</TableCell>
                    {!fixedProjectId ? (
                      <TableCell>
                        <Badge variant="outline">
                          {projectKeyMap.get(inc.projectId) ?? inc.projectId.slice(-6)}
                        </Badge>
                      </TableCell>
                    ) : null}
                    <TableCell>
                      <SeverityBadge severity={inc.severity} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={inc.status} />
                    </TableCell>
                    <TableCell className="text-sm">
                      {inc.reportedBy?.name ?? '—'}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(inc.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setSelectedIncident(inc)}
                          aria-label="Inspect incident"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        {isAdmin && !projectArchived ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeleteId(inc.id)}
                            aria-label="Delete incident"
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pagination meta={data.meta} onPageChange={setPage} />
        </>
      )}

      <IncidentFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        projects={activeProjects}
        fixedProjectId={fixedProjectId}
        onCreated={() => reload()}
      />

      <IncidentDetailDialog
        incident={selectedIncident}
        open={Boolean(selectedIncident)}
        onOpenChange={(open) => {
          if (!open) setSelectedIncident(null);
        }}
        projectArchived={projectArchived}
        onUpdated={(updated) => {
          setSelectedIncident(updated);
          reload();
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => {
          if (!open) setDeleteId(null);
        }}
        title="Delete incident"
        description="This permanently removes the incident and its timeline."
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
