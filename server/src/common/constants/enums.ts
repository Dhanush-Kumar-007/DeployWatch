export const ROLES = ['admin', 'developer', 'viewer'] as const;
export type Role = (typeof ROLES)[number];

export const ENVIRONMENTS = ['development', 'staging', 'production'] as const;
export type Environment = (typeof ENVIRONMENTS)[number];

export const DEPLOYMENT_STATUSES = [
  'pending',
  'in_progress',
  'success',
  'failed',
  'rolled_back',
] as const;
export type DeploymentStatus = (typeof DEPLOYMENT_STATUSES)[number];

export const INCIDENT_STATUSES = [
  'open',
  'investigating',
  'mitigated',
  'resolved',
] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

export const INCIDENT_SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;
export type IncidentSeverity = (typeof INCIDENT_SEVERITIES)[number];

export const ACTIVITY_ENTITY_TYPES = [
  'user',
  'project',
  'deployment',
  'incident',
] as const;
export type ActivityEntityType = (typeof ACTIVITY_ENTITY_TYPES)[number];

export const ACTIVITY_ACTIONS = [
  'user.role_changed',
  'project.created',
  'project.updated',
  'project.archived',
  'project.deleted',
  'project.member_added',
  'project.member_removed',
  'deployment.created',
  'deployment.updated',
  'deployment.status_changed',
  'deployment.deleted',
  'incident.created',
  'incident.updated',
  'incident.status_changed',
  'incident.update_added',
  'incident.deleted',
] as const;
export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];
