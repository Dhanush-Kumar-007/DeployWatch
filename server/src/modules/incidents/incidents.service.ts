import { Types } from 'mongoose';
import type {
  IncidentSeverity,
  IncidentStatus,
} from '../../common/constants/enums';
import { AppError } from '../../common/errors/AppError';
import { logActivity } from '../activity/activity.service';
import { assertDeploymentInProject } from '../deployments/deployments.service';
import {
  assertProjectAccess,
  getAccessibleProjectIds,
  type AccessUser,
} from '../projects/projects.service';
import { UserModel } from '../users/user.model';
import { requireActiveUser } from '../users/users.service';
import { IncidentModel, type IncidentDocument } from './incident.model';

export interface IncidentUpdatePresenter {
  message: string;
  previousStatus?: IncidentStatus;
  status?: IncidentStatus;
  authorId: string;
  author: { id: string; name: string } | null;
  createdAt: string;
}

export interface IncidentPresenter {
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
  updates: IncidentUpdatePresenter[];
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

const VALID_STATUS_TRANSITIONS: Record<IncidentStatus, readonly IncidentStatus[]> = {
  open: ['investigating', 'mitigated', 'resolved'],
  investigating: ['mitigated', 'resolved'],
  mitigated: ['resolved', 'investigating'],
  resolved: [],
};

async function presentIncident(
  incident: IncidentDocument,
): Promise<IncidentPresenter> {
  const userIds: Types.ObjectId[] = [incident.reportedById];
  if (incident.assigneeId) {
    userIds.push(incident.assigneeId);
  }
  for (const update of incident.updates) {
    userIds.push(update.authorId);
  }

  const users = await UserModel.find({ _id: { $in: userIds } });
  const userById = new Map(users.map((user) => [user.id, user]));

  const reporter = userById.get(incident.reportedById.toString());
  const assignee = incident.assigneeId
    ? userById.get(incident.assigneeId.toString())
    : undefined;

  return {
    id: incident.id,
    projectId: incident.projectId.toString(),
    deploymentId: incident.deploymentId?.toString(),
    title: incident.title,
    description: incident.description,
    severity: incident.severity,
    status: incident.status,
    reportedById: incident.reportedById.toString(),
    reportedBy: reporter
      ? { id: reporter.id, name: reporter.name, email: reporter.email }
      : null,
    assigneeId: incident.assigneeId?.toString(),
    assignee: incident.assigneeId
      ? assignee
        ? { id: assignee.id, name: assignee.name, email: assignee.email }
        : null
      : undefined,
    updates: incident.updates.map((update) => {
      const author = userById.get(update.authorId.toString());
      return {
        message: update.message,
        previousStatus: update.previousStatus,
        status: update.status,
        authorId: update.authorId.toString(),
        author: author ? { id: author.id, name: author.name } : null,
        createdAt: update.createdAt.toISOString(),
      };
    }),
    resolvedAt: incident.resolvedAt?.toISOString(),
    createdAt: incident.createdAt?.toISOString() ?? '',
    updatedAt: incident.updatedAt?.toISOString() ?? '',
  };
}

function applyStatusTransition(
  incident: IncidentDocument,
  nextStatus: IncidentStatus,
  authorId: string,
  message?: string,
): IncidentStatus {
  const allowed = VALID_STATUS_TRANSITIONS[incident.status];
  if (!allowed.includes(nextStatus)) {
    throw AppError.invalidTransition(
      `Cannot transition incident from ${incident.status} to ${nextStatus}`,
    );
  }

  const previousStatus = incident.status;
  incident.status = nextStatus;
  if (nextStatus === 'resolved') {
    incident.resolvedAt = new Date();
  }

  incident.updates.push({
    message: message ?? `Status changed from ${previousStatus} to ${nextStatus}`,
    previousStatus,
    status: nextStatus,
    authorId: new Types.ObjectId(authorId),
    createdAt: new Date(),
  });

  return previousStatus;
}

export async function createIncident(
  user: AccessUser,
  input: {
    projectId: string;
    deploymentId?: string;
    title: string;
    description?: string;
    severity: IncidentSeverity;
    assigneeId?: string;
  },
): Promise<IncidentPresenter> {
  await assertProjectAccess(user, input.projectId, 'write');

  if (input.deploymentId) {
    await assertDeploymentInProject(input.deploymentId, input.projectId);
  }
  if (input.assigneeId) {
    await requireActiveUser(input.assigneeId);
  }

  const incident = await IncidentModel.create({
    projectId: new Types.ObjectId(input.projectId),
    deploymentId: input.deploymentId
      ? new Types.ObjectId(input.deploymentId)
      : undefined,
    title: input.title,
    description: input.description,
    severity: input.severity,
    status: 'open',
    reportedById: new Types.ObjectId(user.id),
    assigneeId: input.assigneeId ? new Types.ObjectId(input.assigneeId) : undefined,
    updates: [],
  });

  await logActivity({
    actorId: user.id,
    projectId: input.projectId,
    entityType: 'incident',
    entityId: incident.id,
    action: 'incident.created',
    metadata: {
      severity: incident.severity,
      title: incident.title,
    },
  });

  return presentIncident(incident);
}

export async function listIncidents(
  user: AccessUser,
  query: {
    page: number;
    limit: number;
    projectId?: string;
    severity?: IncidentSeverity;
    status?: IncidentStatus;
    deploymentId?: string;
    assigneeId?: string;
    sortBy?: 'createdAt' | 'updatedAt' | 'severity' | 'status' | 'resolvedAt';
    sortOrder?: 'asc' | 'desc';
  },
): Promise<{ items: IncidentPresenter[]; total: number }> {
  if (query.projectId) {
    await assertProjectAccess(user, query.projectId, 'read');
  }

  const filter: Record<string, unknown> = {};
  if (query.projectId) {
    filter.projectId = new Types.ObjectId(query.projectId);
  } else {
    const scope = await getAccessibleProjectIds(user);
    if (!scope.all) {
      filter.projectId = { $in: scope.ids };
    }
  }

  if (query.severity) {
    filter.severity = query.severity;
  }
  if (query.status) {
    filter.status = query.status;
  }
  if (query.deploymentId) {
    filter.deploymentId = new Types.ObjectId(query.deploymentId);
  }
  if (query.assigneeId) {
    filter.assigneeId = new Types.ObjectId(query.assigneeId);
  }

  const sortField = query.sortBy ?? 'createdAt';
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;

  const [incidents, total] = await Promise.all([
    IncidentModel.find(filter)
      .sort({ [sortField]: sortDirection, createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    IncidentModel.countDocuments(filter),
  ]);

  return {
    items: await Promise.all(incidents.map(presentIncident)),
    total,
  };
}

export async function getIncident(
  user: AccessUser,
  id: string,
): Promise<IncidentPresenter> {
  const incident = await IncidentModel.findById(id);
  if (!incident) {
    throw AppError.notFound('Incident not found');
  }

  await assertProjectAccess(user, incident.projectId.toString(), 'read');
  return presentIncident(incident);
}

export async function updateIncident(
  user: AccessUser,
  id: string,
  input: {
    title?: string;
    description?: string;
    severity?: IncidentSeverity;
    status?: IncidentStatus;
    assigneeId?: string | null;
    deploymentId?: string | null;
  },
): Promise<IncidentPresenter> {
  const incident = await IncidentModel.findById(id);
  if (!incident) {
    throw AppError.notFound('Incident not found');
  }

  const projectId = incident.projectId.toString();
  await assertProjectAccess(user, projectId, 'write');

  if (typeof input.deploymentId === 'string') {
    await assertDeploymentInProject(input.deploymentId, projectId);
  }
  if (typeof input.assigneeId === 'string') {
    await requireActiveUser(input.assigneeId);
  }

  const fields: string[] = [];
  if (input.title !== undefined && input.title !== incident.title) {
    fields.push('title');
    incident.title = input.title;
  }
  if (input.description !== undefined && input.description !== incident.description) {
    fields.push('description');
    incident.description = input.description;
  }
  if (input.severity !== undefined && input.severity !== incident.severity) {
    fields.push('severity');
    incident.severity = input.severity;
  }
  let previousStatus: IncidentStatus | undefined;
  if (input.status !== undefined && input.status !== incident.status) {
    fields.push('status');
    previousStatus = applyStatusTransition(incident, input.status, user.id);
  }
  if (input.assigneeId !== undefined) {
    fields.push('assigneeId');
    incident.assigneeId = input.assigneeId
      ? new Types.ObjectId(input.assigneeId)
      : undefined;
  }
  if (input.deploymentId !== undefined) {
    fields.push('deploymentId');
    incident.deploymentId = input.deploymentId
      ? new Types.ObjectId(input.deploymentId)
      : undefined;
  }

  await incident.save();

  await logActivity({
    actorId: user.id,
    projectId,
    entityType: 'incident',
    entityId: incident.id,
    action: 'incident.updated',
    metadata: { fields },
  });

  if (previousStatus !== undefined && input.status !== undefined) {
    await logActivity({
      actorId: user.id,
      projectId,
      entityType: 'incident',
      entityId: incident.id,
      action: 'incident.status_changed',
      metadata: { from: previousStatus, to: input.status },
    });
  }

  return presentIncident(incident);
}

export async function updateIncidentStatus(
  user: AccessUser,
  id: string,
  input: { status: IncidentStatus; message?: string },
): Promise<IncidentPresenter> {
  const incident = await IncidentModel.findById(id);
  if (!incident) {
    throw AppError.notFound('Incident not found');
  }

  const projectId = incident.projectId.toString();
  await assertProjectAccess(user, projectId, 'write');

  const previousStatus = applyStatusTransition(
    incident,
    input.status,
    user.id,
    input.message,
  );

  await incident.save();

  await logActivity({
    actorId: user.id,
    projectId,
    entityType: 'incident',
    entityId: incident.id,
    action: 'incident.status_changed',
    metadata: { from: previousStatus, to: input.status },
  });

  return presentIncident(incident);
}

export async function addIncidentUpdate(
  user: AccessUser,
  id: string,
  input: { message: string; status?: IncidentStatus },
): Promise<IncidentPresenter> {
  const incident = await IncidentModel.findById(id);
  if (!incident) {
    throw AppError.notFound('Incident not found');
  }

  const projectId = incident.projectId.toString();
  await assertProjectAccess(user, projectId, 'write');

  let previousStatus: IncidentStatus | undefined;
  if (input.status !== undefined) {
    previousStatus = applyStatusTransition(
      incident,
      input.status,
      user.id,
      input.message,
    );
  } else {
    incident.updates.push({
      message: input.message,
      authorId: new Types.ObjectId(user.id),
      createdAt: new Date(),
    });
  }

  await incident.save();

  await logActivity({
    actorId: user.id,
    projectId,
    entityType: 'incident',
    entityId: incident.id,
    action: 'incident.update_added',
    metadata: input.status ? { status: input.status } : {},
  });

  if (input.status !== undefined && previousStatus !== undefined) {
    await logActivity({
      actorId: user.id,
      projectId,
      entityType: 'incident',
      entityId: incident.id,
      action: 'incident.status_changed',
      metadata: { from: previousStatus, to: input.status },
    });
  }

  return presentIncident(incident);
}

export async function deleteIncident(
  user: AccessUser,
  id: string,
): Promise<void> {
  const incident = await IncidentModel.findById(id);
  if (!incident) {
    throw AppError.notFound('Incident not found');
  }

  const projectId = incident.projectId.toString();
  await assertProjectAccess(user, projectId, 'write');

  await IncidentModel.deleteOne({ _id: incident._id });

  await logActivity({
    actorId: user.id,
    projectId,
    entityType: 'incident',
    entityId: incident.id,
    action: 'incident.deleted',
    metadata: { title: incident.title, severity: incident.severity },
  });
}
