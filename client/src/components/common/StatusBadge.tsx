import { Badge } from '@/components/ui/badge';
import type { DeploymentStatus } from '@/types/deployment.types';
import type { IncidentStatus } from '@/types/incident.types';

const STATUS_STYLES: Record<DeploymentStatus | IncidentStatus, string> = {
  pending: 'bg-slate-100 text-slate-800 border-slate-200',
  in_progress: 'bg-blue-100 text-blue-800 border-blue-200',
  success: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  failed: 'bg-red-100 text-red-800 border-red-200',
  rolled_back: 'bg-amber-100 text-amber-800 border-amber-200',
  open: 'bg-red-100 text-red-800 border-red-200',
  investigating: 'bg-amber-100 text-amber-800 border-amber-200',
  mitigated: 'bg-blue-100 text-blue-800 border-blue-200',
  resolved: 'bg-emerald-100 text-emerald-800 border-emerald-200',
};

const LABELS: Record<DeploymentStatus | IncidentStatus, string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  success: 'Success',
  failed: 'Failed',
  rolled_back: 'Rolled Back',
  open: 'Open',
  investigating: 'Investigating',
  mitigated: 'Mitigated',
  resolved: 'Resolved',
};

export function StatusBadge({
  status,
}: {
  status: DeploymentStatus | IncidentStatus;
}) {
  return (
    <Badge variant="outline" className={STATUS_STYLES[status]}>
      {LABELS[status]}
    </Badge>
  );
}
