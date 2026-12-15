import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { extractApiError, mapFieldErrors } from '@/api/axiosInstance';
import * as deploymentsApi from '@/api/deployments.api';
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
import type { Deployment, Environment } from '@/types/deployment.types';
import type { ProjectListItem } from '@/types/project.types';

function DeploymentFormInner({
  onOpenChange,
  projects,
  fixedProjectId,
  onCreated,
}: {
  onOpenChange: (open: boolean) => void;
  projects: ProjectListItem[];
  fixedProjectId?: string;
  onCreated: (deployment: Deployment) => void;
}) {
  const [projectId, setProjectId] = useState(fixedProjectId ?? projects[0]?.id ?? '');
  const [environment, setEnvironment] = useState<Environment>('staging');
  const [version, setVersion] = useState('');
  const [branch, setBranch] = useState('main');
  const [commitSha, setCommitSha] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const errors: Record<string, string> = {};
    if (!projectId) errors.projectId = 'Project is required';
    if (!version.trim()) errors.version = 'Version is required';
    if (commitSha.trim() && !/^[a-f0-9]{7,40}$/i.test(commitSha.trim())) {
      errors.commitSha = 'Commit SHA must be 7 to 40 hex characters';
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const created = await deploymentsApi.createDeployment({
        projectId,
        environment,
        version: version.trim(),
        branch: branch.trim() || 'main',
        commitSha: commitSha.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      toast.success('Deployment created');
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
        <DialogTitle>New Deployment</DialogTitle>
        <DialogDescription>
          Record a new deployment for a project environment.
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={handleSubmit} className="space-y-4">
        {!fixedProjectId ? (
          <div className="space-y-2">
            <Label>Project</Label>
            <Select value={projectId} onValueChange={setProjectId}>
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
            {fieldErrors.projectId ? (
              <p className="text-xs text-destructive">{fieldErrors.projectId}</p>
            ) : null}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Environment</Label>
            <Select
              value={environment}
              onValueChange={(val) => setEnvironment(val as Environment)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="development">development</SelectItem>
                <SelectItem value="staging">staging</SelectItem>
                <SelectItem value="production">production</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="dep-version">Version</Label>
            <Input
              id="dep-version"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              placeholder="v1.4.2"
            />
            {fieldErrors.version ? (
              <p className="text-xs text-destructive">{fieldErrors.version}</p>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="dep-branch">Branch</Label>
            <Input
              id="dep-branch"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              placeholder="main"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="dep-sha">Commit SHA</Label>
            <Input
              id="dep-sha"
              value={commitSha}
              onChange={(e) => setCommitSha(e.target.value)}
              placeholder="a1b2c3d"
            />
            {fieldErrors.commitSha ? (
              <p className="text-xs text-destructive">{fieldErrors.commitSha}</p>
            ) : null}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="dep-notes">Notes</Label>
          <Textarea
            id="dep-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            maxLength={1000}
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
            {submitting ? 'Creating...' : 'Create deployment'}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

export function DeploymentFormDialog({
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
  onCreated: (deployment: Deployment) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <DeploymentFormInner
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
