import { useState, type FormEvent } from 'react';
import { Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { extractApiError } from '@/api/axiosInstance';
import * as projectsApi from '@/api/projects.api';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/context/AuthContext';
import { useFetch } from '@/hooks/useFetch';
import * as usersApi from '@/api/users.api';
import { formatDateTime } from '@/lib/formatters';
import type { ProjectDetail } from '@/types/project.types';

export function ProjectMembersCard({
  project,
  canManage,
  onUpdated,
}: {
  project: ProjectDetail;
  canManage: boolean;
  onUpdated: (updated: ProjectDetail) => void;
}) {
  const { isAdmin } = useAuth();
  const [selectedUserId, setSelectedUserId] = useState('');
  const [manualUserId, setManualUserId] = useState('');
  const [adding, setAdding] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const usersQuery = useFetch(
    () => usersApi.listUsers({ limit: 50 }),
    [],
    isAdmin && canManage && !project.isArchived,
  );

  const existingIds = new Set([
    project.ownerId,
    ...project.members.map((m) => m.user.id),
  ]);
  const availableUsers = (usersQuery.data?.items ?? []).filter(
    (u) => u.isActive && !existingIds.has(u.id),
  );

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    const userId = isAdmin ? selectedUserId : manualUserId.trim();
    if (!userId) return;

    setAdding(true);
    try {
      const updated = await projectsApi.addProjectMember(project.id, userId);
      toast.success('Member added');
      setSelectedUserId('');
      setManualUserId('');
      onUpdated(updated);
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setAdding(false);
    }
  }

  async function handleRemove() {
    if (!confirmRemoveId) return;
    setRemovingId(confirmRemoveId);
    try {
      const updated = await projectsApi.removeProjectMember(
        project.id,
        confirmRemoveId,
      );
      toast.success('Member removed');
      setConfirmRemoveId(null);
      onUpdated(updated);
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Members ({project.members.length + 1})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {canManage && !project.isArchived ? (
          <form onSubmit={handleAdd} className="flex flex-wrap gap-2">
            {isAdmin ? (
              <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                <SelectTrigger className="w-full sm:w-64">
                  <SelectValue placeholder="Select a user to add" />
                </SelectTrigger>
                <SelectContent>
                  {availableUsers.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.name} ({u.role})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                value={manualUserId}
                onChange={(e) => setManualUserId(e.target.value)}
                placeholder="Paste user ID (admin-only user directory)"
                className="w-full sm:w-72"
              />
            )}
            <Button
              type="submit"
              size="sm"
              disabled={adding || !(isAdmin ? selectedUserId : manualUserId.trim())}
            >
              <UserPlus className="h-4 w-4" />
              Add member
            </Button>
          </form>
        ) : null}

        <div className="divide-y rounded-md border">
          <div className="flex items-center justify-between p-3 text-sm">
            <div>
              <p className="font-medium">{project.owner.name}</p>
              <p className="text-xs text-muted-foreground">{project.owner.email}</p>
            </div>
            <Badge>Owner</Badge>
          </div>
          {project.members.map((member) => (
            <div
              key={member.user.id}
              className="flex items-center justify-between gap-2 p-3 text-sm"
            >
              <div>
                <p className="font-medium">{member.user.name}</p>
                <p className="text-xs text-muted-foreground">
                  {member.user.email} · Added {formatDateTime(member.addedAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="capitalize">
                  {member.user.role}
                </Badge>
                {canManage && !project.isArchived ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setConfirmRemoveId(member.user.id)}
                    aria-label={`Remove ${member.user.name}`}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </CardContent>

      <ConfirmDialog
        open={Boolean(confirmRemoveId)}
        onOpenChange={(open) => {
          if (!open) setConfirmRemoveId(null);
        }}
        title="Remove member"
        description="This user will immediately lose access to this project."
        confirmLabel="Remove"
        destructive
        loading={Boolean(removingId)}
        onConfirm={handleRemove}
      />
    </Card>
  );
}
