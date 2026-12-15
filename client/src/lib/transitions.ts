import type { DeploymentStatus } from '@/types/deployment.types';
import type { IncidentStatus } from '@/types/incident.types';

export const DEPLOYMENT_TRANSITIONS: Record<
  DeploymentStatus,
  readonly DeploymentStatus[]
> = {
  pending: ['in_progress', 'success', 'failed'],
  in_progress: ['success', 'failed', 'rolled_back'],
  success: ['rolled_back'],
  failed: ['rolled_back'],
  rolled_back: [],
};

export const INCIDENT_TRANSITIONS: Record<
  IncidentStatus,
  readonly IncidentStatus[]
> = {
  open: ['investigating', 'mitigated', 'resolved'],
  investigating: ['mitigated', 'resolved'],
  mitigated: ['resolved', 'investigating'],
  resolved: [],
};
