export type IncidentSeverity = 'low' | 'medium' | 'high' | 'critical';
export type IncidentStatus = 'open' | 'investigating' | 'mitigated' | 'resolved';

export interface IncidentUpdate {
  message: string;
  previousStatus?: IncidentStatus;
  status?: IncidentStatus;
  authorId: string;
  author: { id: string; name: string } | null;
  createdAt: string;
}

export interface Incident {
  id: string;
  projectId: string;
  deploymentId?: string;
  title: string;
  description?: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  reportedById: string;
  reportedBy: { id: string; name: string; email: string } | null;
  assigneeId?: string;
  assignee?: { id: string; name: string; email: string } | null;
  updates: IncidentUpdate[];
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateIncidentInput {
  projectId: string;
  deploymentId?: string;
  title: string;
  description?: string;
  severity: IncidentSeverity;
  assigneeId?: string;
}

export interface UpdateIncidentInput {
  title?: string;
  description?: string;
  severity?: IncidentSeverity;
  status?: IncidentStatus;
  assigneeId?: string | null;
  deploymentId?: string | null;
}
