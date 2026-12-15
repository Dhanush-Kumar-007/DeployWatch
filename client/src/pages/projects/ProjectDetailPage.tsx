import { useState } from 'react';
import { Archive, ArchiveRestore, ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { extractApiError } from '@/api/axiosInstance';
import * as projectsApi from '@/api/projects.api';
import { ActivitySection } from '@/components/activity/ActivitySection';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DeploymentsSection } from '@/components/deployments/DeploymentsSection';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { IncidentsSection } from '@/components/incidents/IncidentsSection';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { ProjectFormDialog } from '@/components/projects/ProjectFormDialog';
import { ProjectMembersCard } from '@/components/projects/ProjectMembersCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/context/AuthContext';
import { useProject } from '@/hooks/useEntities';
import { formatDateTime } from '@/lib/formatters';

export default function ProjectDetailPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const { data: project, loading, error, reload } = useProject(projectId);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (loading) return <LoadingSkeleton rows={6} />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!project) {
    return (
      <EmptyState
        title="Project not found"
        description="This project does not exist or you do not have access."
      />
    );
  }

  const canManage = project.myAccess === 'owner' || project.myAccess === 'admin';

  async function handleToggleArchive() {
    if (!project) return;
    setBusy(true);
    try {
      if (project.isArchived) {
        await projectsApi.unarchiveProject(project.id);
        toast.success('Project unarchived');
      } else {
        await projectsApi.archiveProject(project.id);
        toast.success('Project archived');
      }
      reload();
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!project) return;
    setBusy(true);
    try {
      await projectsApi.deleteProject(project.id);
      toast.success('Project deleted');
      navigate('/projects', { replace: true });
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            to="/projects"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Projects
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">{project.name}</h1>
            <Badge variant="outline">{project.key}</Badge>
            <Badge variant="secondary" className="capitalize">
              {project.myAccess}
            </Badge>
            {project.isArchived ? (
              <Badge variant="destructive">Archived</Badge>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManage && !project.isArchived ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditOpen(true)}
            >
              <Pencil className="h-4 w-4" />
              Edit
            </Button>
          ) : null}
          {canManage ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => void handleToggleArchive()}
            >
              {project.isArchived ? (
                <>
                  <ArchiveRestore className="h-4 w-4" />
                  Unarchive
                </>
              ) : (
                <>
                  <Archive className="h-4 w-4" />
                  Archive
                </>
              )}
            </Button>
          ) : null}
          {isAdmin ? (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </Button>
          ) : null}
        </div>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="deployments">Deployments</TabsTrigger>
          <TabsTrigger value="incidents">Incidents</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p>
                <span className="font-medium">Description:</span>{' '}
                {project.description || '—'}
              </p>
              <p>
                <span className="font-medium">Repository:</span>{' '}
                {project.repositoryUrl ? (
                  <a
                    href={project.repositoryUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary underline"
                  >
                    {project.repositoryUrl}
                  </a>
                ) : (
                  '—'
                )}
              </p>
              <p>
                <span className="font-medium">Created:</span>{' '}
                {formatDateTime(project.createdAt)}
              </p>
            </CardContent>
          </Card>

          <ProjectMembersCard
            project={project}
            canManage={canManage}
            onUpdated={() => reload()}
          />
        </TabsContent>

        <TabsContent value="deployments" className="mt-4">
          <DeploymentsSection
            fixedProjectId={project.id}
            projectArchived={project.isArchived}
          />
        </TabsContent>

        <TabsContent value="incidents" className="mt-4">
          <IncidentsSection
            fixedProjectId={project.id}
            projectArchived={project.isArchived}
          />
        </TabsContent>

        <TabsContent value="activity" className="mt-4">
          <ActivitySection fixedProjectId={project.id} />
        </TabsContent>
      </Tabs>

      <ProjectFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        project={project}
        onSaved={() => reload()}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete project"
        description="This permanently deletes the project and all its deployments and incidents. Activity logs are preserved."
        confirmLabel="Delete project"
        destructive
        loading={busy}
        onConfirm={handleDelete}
      />
    </div>
  );
}
