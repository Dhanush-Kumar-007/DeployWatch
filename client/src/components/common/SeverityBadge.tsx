import { Badge } from '@/components/ui/badge';
import type { IncidentSeverity } from '@/types/incident.types';

const SEVERITY_STYLES: Record<IncidentSeverity, string> = {
  low: 'bg-slate-100 text-slate-700 border-slate-200',
  medium: 'bg-amber-100 text-amber-800 border-amber-200',
  high: 'bg-orange-100 text-orange-800 border-orange-200',
  critical: 'bg-red-100 text-red-800 border-red-200',
};

export function SeverityBadge({ severity }: { severity: IncidentSeverity }) {
  return (
    <Badge variant="outline" className={`capitalize ${SEVERITY_STYLES[severity]}`}>
      {severity}
    </Badge>
  );
}
