import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { extractApiError, mapFieldErrors } from '@/api/axiosInstance';
import * as deploymentsApi from '@/api/deployments.api';
import * as incidentsApi from '@/api/incidents.api';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useFetch } from '@/hooks/useFetch';
import type { Incident, IncidentSeverity } from '@/types/incident.types';
import type { ProjectListItem } from '@/types/project.types';

function IncidentFormInner({
  onOpenChange,
  projects,
  fixedProjectId,
  onCreated,
}: {
  onOpenChange: (open: boolean) => void;
  projects: ProjectListItem[];
  fixedProjectId?: string;
  onCreated: (incident: Incident) => void;
}) {
  const [projectId, setProjectId] = useState(fixedProjectId ?? projects[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState<IncidentSeverity>('high');
  const [deploymentId, setDeploymentId] = useState('none');
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const deploymentsQuery = useFetch(
    () => deploymentsApi.listDeployments({ projectId, limit: 20 }),
    [projectId],
    Boolean(projectId),
  );

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const errors: Record<string, string> = {};
    if (!projectId) errors.projectId = 'Project is required';
    if (title.trim().length < 5 || title.trim().length > 120) {
      errors.title = 'Title must be 5 to 120 characters';
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const created = await incidentsApi.createIncident({
        projectId,
        title: title.trim(),
        description: description.trim() || undefined,
        severity,
        deploymentId: deploymentId !== 'none' ? deploymentId : undefined,
      });
      toast.success('Incident reported');
      onOpenChange(false);
      onCreated(created);
    } catch (err) {
      toast.error(extractApiError(err).message);
      setFieldErrors(mapFieldErrors(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <DialogContent className="max-w-md">
      <DialogHeader>
        <DialogTitle>Report Incident</DialogTitle>
        <DialogDescription>
          Log an operational issue and optionally link a deployment.
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={handleSubmit} className="space-y-4">
        {!fixedProjectId ? (
          <div className="space-y-2">
            <Label>Project</Label>
            <Select
              value={projectId}
              onValueChange={(val) => {
                setProjectId(val);
                setDeploymentId('none');
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select project" />
              </SelectTrigger>
              <SelectContent>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.key} — {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}

        <div className="space-y-2">
          <Label htmlFor="inc-title">Title</Label>
          <Input
            id="inc-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Checkout 504 gateway timeout"
          />
          {fieldErrors.title ? (
            <p className="text-xs text-destructive">{fieldErrors.title}</p>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Severity</Label>
            <Select
              value={severity}
              onValueChange={(val) => setSeverity(val as IncidentSeverity)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">low</SelectItem>
                <SelectItem value="medium">medium</SelectItem>
                <SelectItem value="high">high</SelectItem>
                <SelectItem value="critical">critical</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Linked Deployment</Label>
            <Select value={deploymentId} onValueChange={setDeploymentId}>
              <SelectTrigger>
                <SelectValue placeholder="Optional" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {(deploymentsQuery.data?.items ?? []).map((dep) => (
                  <SelectItem key={dep.id} value={dep.id}>
                    {dep.environment} · {dep.version}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="inc-desc">Description</Label>
          <Textarea
            id="inc-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            maxLength={2000}
          />
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Submitting...' : 'Create incident'}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

export function IncidentFormDialog({
  open,
  onOpenChange,
  projects,
  fixedProjectId,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projects: ProjectListItem[];
  fixedProjectId?: string;
  onCreated: (incident: Incident) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <IncidentFormInner
          key={fixedProjectId ?? 'all'}
          onOpenChange={onOpenChange}
          projects={projects}
          fixedProjectId={fixedProjectId}
          onCreated={onCreated}
        />
      ) : null}
    </Dialog>
  );
}
