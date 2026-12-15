import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { extractApiError } from '@/api/axiosInstance';
import * as incidentsApi from '@/api/incidents.api';
import { SeverityBadge } from '@/components/common/SeverityBadge';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/context/AuthContext';
import { formatDateTime } from '@/lib/formatters';
import { INCIDENT_TRANSITIONS } from '@/lib/transitions';
import type { Incident, IncidentStatus } from '@/types/incident.types';

export function IncidentDetailDialog({
  incident,
  open,
  onOpenChange,
  projectArchived = false,
  onUpdated,
}: {
  incident: Incident | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectArchived?: boolean;
  onUpdated: (updated: Incident) => void;
}) {
  const { canWrite } = useAuth();
  const [message, setMessage] = useState('');
  const [nextStatus, setNextStatus] = useState<string>('keep');
  const [submitting, setSubmitting] = useState(false);

  if (!incident) return null;

  const allowedTransitions = INCIDENT_TRANSITIONS[incident.status];

  async function handleAddUpdate(event: FormEvent) {
    event.preventDefault();
    if (!incident || !message.trim()) return;

    setSubmitting(true);
    try {
      const updated = await incidentsApi.addIncidentUpdate(incident.id, {
        message: message.trim(),
        status: nextStatus !== 'keep' ? (nextStatus as IncidentStatus) : undefined,
      });
      toast.success('Timeline updated');
      setMessage('');
      setNextStatus('keep');
      onUpdated(updated);
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{incident.title}</DialogTitle>
          <DialogDescription>
            Reported by {incident.reportedBy?.name ?? 'Unknown'} on{' '}
            {formatDateTime(incident.createdAt)}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={incident.severity} />
            <StatusBadge status={incident.status} />
            {incident.resolvedAt ? (
              <span className="text-xs text-muted-foreground">
                Resolved {formatDateTime(incident.resolvedAt)}
              </span>
            ) : null}
          </div>

          <p className="text-sm text-muted-foreground">
            {incident.description || 'No description provided.'}
          </p>

          <Separator />

          <div className="space-y-3">
            <h4 className="text-sm font-semibold">
              Timeline ({incident.updates.length})
            </h4>
            {incident.updates.length === 0 ? (
              <p className="text-xs text-muted-foreground">No updates yet.</p>
            ) : (
              <div className="space-y-3">
                {incident.updates.map((entry, idx) => (
                  <div
                    key={`${entry.createdAt}-${idx}`}
                    className="rounded-md border bg-muted/30 p-3 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">
                        {entry.author?.name ?? 'System'}
                      </span>
                      <span>{formatDateTime(entry.createdAt)}</span>
                    </div>
                    {entry.status ? (
                      <p className="mt-1 text-xs font-medium">
                        {entry.previousStatus ? `${entry.previousStatus} → ` : ''}
                        {entry.status}
                      </p>
                    ) : null}
                    <p className="mt-1">{entry.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {canWrite && !projectArchived ? (
            <>
              <Separator />
              <form onSubmit={handleAddUpdate} className="space-y-3">
                <div className="space-y-2">
                  <Label htmlFor="inc-update-msg">Add Timeline Update</Label>
                  <Textarea
                    id="inc-update-msg"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Describe findings or mitigation steps..."
                    rows={2}
                    maxLength={1000}
                  />
                </div>
                {allowedTransitions.length > 0 ? (
                  <div className="space-y-2">
                    <Label>Status Transition (optional)</Label>
                    <Select value={nextStatus} onValueChange={setNextStatus}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="keep">
                          Keep ({incident.status})
                        </SelectItem>
                        {allowedTransitions.map((st) => (
                          <SelectItem key={st} value={st}>
                            {st}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}
                <Button
                  type="submit"
                  size="sm"
                  disabled={submitting || !message.trim()}
                >
                  {submitting ? 'Posting...' : 'Post update'}
                </Button>
              </form>
            </>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
