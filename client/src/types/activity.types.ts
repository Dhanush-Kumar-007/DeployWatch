export type ActivityEntityType = 'user' | 'project' | 'deployment' | 'incident';

export type ActivityAction =
  | 'user.role_changed'
  | 'project.created'
  | 'project.updated'
  | 'project.archived'
  | 'project.deleted'
  | 'project.member_added'
  | 'project.member_removed'
  | 'deployment.created'
  | 'deployment.updated'
  | 'deployment.status_changed'
  | 'deployment.deleted'
  | 'incident.created'
  | 'incident.updated'
  | 'incident.status_changed'
  | 'incident.update_added'
  | 'incident.deleted';

export interface ActivityItem {
  id: string;
  action: ActivityAction;
  entityType: ActivityEntityType;
  entityId: string;
  projectId?: string;
  metadata: Record<string, unknown>;
  actor: { id: string; name: string } | null;
  createdAt: string;
}
