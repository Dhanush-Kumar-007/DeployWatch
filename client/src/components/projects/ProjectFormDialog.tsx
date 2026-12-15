import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { extractApiError, mapFieldErrors } from '@/api/axiosInstance';
import * as projectsApi from '@/api/projects.api';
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
import { Textarea } from '@/components/ui/textarea';
import type { ProjectDetail } from '@/types/project.types';

function ProjectFormInner({
  project,
  onOpenChange,
  onSaved,
}: {
  project?: ProjectDetail;
  onOpenChange: (open: boolean) => void;
  onSaved: (saved: ProjectDetail) => void;
}) {
  const isEdit = Boolean(project);
  const [name, setName] = useState(project?.name ?? '');
  const [key, setKey] = useState(project?.key ?? '');
  const [description, setDescription] = useState(project?.description ?? '');
  const [repositoryUrl, setRepositoryUrl] = useState(project?.repositoryUrl ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const errors: Record<string, string> = {};
    if (name.trim().length < 3 || name.trim().length > 80) {
      errors.name = 'Name must be 3 to 80 characters';
    }
    if (!isEdit && !/^[A-Z][A-Z0-9]{1,9}$/.test(key.trim().toUpperCase())) {
      errors.key = 'Key must start with a letter and be 2–10 alphanumeric chars';
    }
    if (repositoryUrl.trim() && !/^https?:\/\//i.test(repositoryUrl.trim())) {
      errors.repositoryUrl = 'URL must start with http:// or https://';
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const saved = isEdit && project
        ? await projectsApi.updateProject(project.id, {
            name: name.trim(),
            description: description.trim() || undefined,
            repositoryUrl: repositoryUrl.trim() || undefined,
          })
        : await projectsApi.createProject({
            name: name.trim(),
            key: key.trim().toUpperCase(),
            description: description.trim() || undefined,
            repositoryUrl: repositoryUrl.trim() || undefined,
          });
      toast.success(isEdit ? 'Project updated' : 'Project created');
      onOpenChange(false);
      onSaved(saved);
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
        <DialogTitle>{isEdit ? 'Edit Project' : 'New Project'}</DialogTitle>
        <DialogDescription>
          {isEdit
            ? 'Update project metadata. Project key cannot be changed.'
            : 'Create a project to track deployments and incidents.'}
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="proj-name">Name</Label>
          <Input
            id="proj-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Payments API"
          />
          {fieldErrors.name ? (
            <p className="text-xs text-destructive">{fieldErrors.name}</p>
          ) : null}
        </div>
        {!isEdit ? (
          <div className="space-y-2">
            <Label htmlFor="proj-key">Key</Label>
            <Input
              id="proj-key"
              value={key}
              onChange={(e) => setKey(e.target.value.toUpperCase())}
              placeholder="PAY"
              maxLength={10}
            />
            {fieldErrors.key ? (
              <p className="text-xs text-destructive">{fieldErrors.key}</p>
            ) : null}
          </div>
        ) : null}
        <div className="space-y-2">
          <Label htmlFor="proj-desc">Description</Label>
          <Textarea
            id="proj-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            maxLength={500}
          />
          {fieldErrors.description ? (
            <p className="text-xs text-destructive">{fieldErrors.description}</p>
          ) : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="proj-repo">Repository URL</Label>
          <Input
            id="proj-repo"
            value={repositoryUrl}
            onChange={(e) => setRepositoryUrl(e.target.value)}
            placeholder="https://github.com/org/repo"
          />
          {fieldErrors.repositoryUrl ? (
            <p className="text-xs text-destructive">{fieldErrors.repositoryUrl}</p>
          ) : null}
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
            {submitting ? 'Saving...' : isEdit ? 'Save changes' : 'Create project'}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

export function ProjectFormDialog({
  open,
  onOpenChange,
  project,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project?: ProjectDetail;
  onSaved: (saved: ProjectDetail) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <ProjectFormInner
          key={project?.id ?? 'new'}
          project={project}
          onOpenChange={onOpenChange}
          onSaved={onSaved}
        />
      ) : null}
    </Dialog>
  );
}
