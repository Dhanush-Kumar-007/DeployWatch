import { Types } from 'mongoose';
import type {
  DeploymentStatus,
  Environment,
} from '../../common/constants/enums';
import { AppError } from '../../common/errors/AppError';
import { logActivity } from '../activity/activity.service';
import {
  assertProjectAccess,
  getAccessibleProjectIds,
  type AccessUser,
} from '../projects/projects.service';
import { UserModel } from '../users/user.model';
import { DeploymentModel, type DeploymentDocument } from './deployment.model';

export interface DeploymentPresenter {
  id: string;
  projectId: string;
  environment: Environment;
  version: string;
  branch: string;
  commitSha?: string;
  status: DeploymentStatus;
  triggeredById: string;
  triggeredBy: { id: string; name: string; email: string } | null;
  notes?: string;
  startedAt: string;
  finishedAt?: string;
  durationSeconds?: number;
  createdAt: string;
  updatedAt: string;
}

const VALID_STATUS_TRANSITIONS: Record<DeploymentStatus, readonly DeploymentStatus[]> = {
  pending: ['in_progress', 'success', 'failed'],
  in_progress: ['success', 'failed', 'rolled_back'],
  success: ['rolled_back'],
  failed: ['rolled_back'],
  rolled_back: [],
};

const TERMINAL_STATUSES = new Set<DeploymentStatus>([
  'success',
  'failed',
  'rolled_back',
]);

function mapDeployment(
  deployment: DeploymentDocument,
  user: InstanceType<typeof UserModel> | null | undefined,
): DeploymentPresenter {
  return {
    id: deployment.id,
    projectId: deployment.projectId.toString(),
    environment: deployment.environment,
    version: deployment.version,
    branch: deployment.branch,
    commitSha: deployment.commitSha,
    status: deployment.status,
    triggeredById: deployment.triggeredById.toString(),
    triggeredBy: user ? { id: user.id, name: user.name, email: user.email } : null,
    notes: deployment.notes,
    startedAt: deployment.startedAt.toISOString(),
    finishedAt: deployment.finishedAt?.toISOString(),
    durationSeconds: deployment.durationSeconds,
    createdAt: deployment.createdAt?.toISOString() ?? '',
    updatedAt: deployment.updatedAt?.toISOString() ?? '',
  };
}

async function presentDeployment(
  deployment: DeploymentDocument,
): Promise<DeploymentPresenter> {
  const user = await UserModel.findById(deployment.triggeredById);
  return mapDeployment(deployment, user);
}

async function presentDeployments(
  deployments: DeploymentDocument[],
): Promise<DeploymentPresenter[]> {
  if (deployments.length === 0) return [];
  const userIds = deployments.map((d) => d.triggeredById);
  const users = await UserModel.find({ _id: { $in: userIds } });
  const userById = new Map(users.map((u) => [u.id, u]));
  return deployments.map((d) =>
    mapDeployment(d, userById.get(d.triggeredById.toString())),
  );
}

export async function createDeployment(
  user: AccessUser,
  input: {
    projectId: string;
    environment: Environment;
    version: string;
    branch: string;
    commitSha?: string;
    notes?: string;
  },
): Promise<DeploymentPresenter> {
  await assertProjectAccess(user, input.projectId, 'write');

  const deployment = await DeploymentModel.create({
    projectId: new Types.ObjectId(input.projectId),
    environment: input.environment,
    version: input.version,
    branch: input.branch,
    commitSha: input.commitSha,
    notes: input.notes,
    status: 'pending',
    triggeredById: new Types.ObjectId(user.id),
    startedAt: new Date(),
  });

  await logActivity({
    actorId: user.id,
    projectId: input.projectId,
    entityType: 'deployment',
    entityId: deployment.id,
    action: 'deployment.created',
    metadata: {
      environment: deployment.environment,
      version: deployment.version,
    },
  });

  return presentDeployment(deployment);
}

export async function listDeployments(
  user: AccessUser,
  query: {
    page: number;
    limit: number;
    projectId?: string;
    environment?: Environment;
    status?: DeploymentStatus;
    sortBy?: 'startedAt' | 'createdAt' | 'updatedAt' | 'version' | 'status' | 'environment';
    sortOrder?: 'asc' | 'desc';
  },
): Promise<{ items: DeploymentPresenter[]; total: number }> {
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

  if (query.environment) {
    filter.environment = query.environment;
  }
  if (query.status) {
    filter.status = query.status;
  }

  const sortField = query.sortBy ?? 'startedAt';
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;

  const [deployments, total] = await Promise.all([
    DeploymentModel.find(filter)
      .sort({ [sortField]: sortDirection, createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    DeploymentModel.countDocuments(filter),
  ]);

  return {
    items: await presentDeployments(deployments),
    total,
  };
}

export async function getDeployment(
  user: AccessUser,
  id: string,
): Promise<DeploymentPresenter> {
  const deployment = await DeploymentModel.findById(id);
  if (!deployment) {
    throw AppError.notFound('Deployment not found');
  }

  await assertProjectAccess(user, deployment.projectId.toString(), 'read');
  return presentDeployment(deployment);
}

export async function updateDeployment(
  user: AccessUser,
  id: string,
  input: {
    version?: string;
    branch?: string;
    commitSha?: string;
    notes?: string;
    status?: DeploymentStatus;
  },
): Promise<DeploymentPresenter> {
  const deployment = await DeploymentModel.findById(id);
  if (!deployment) {
    throw AppError.notFound('Deployment not found');
  }

  await assertProjectAccess(user, deployment.projectId.toString(), 'write');

  const fields: string[] = [];
  for (const field of ['version', 'branch', 'commitSha', 'notes'] as const) {
    if (input[field] !== undefined && input[field] !== deployment[field]) {
      fields.push(field);
    }
  }

  let previousStatus: DeploymentStatus | undefined;
  if (input.status !== undefined && input.status !== deployment.status) {
    const allowed = VALID_STATUS_TRANSITIONS[deployment.status];
    if (!allowed.includes(input.status)) {
      throw AppError.invalidTransition(
        `Cannot transition deployment from ${deployment.status} to ${input.status}`,
      );
    }
    previousStatus = deployment.status;
    deployment.status = input.status;
    fields.push('status');
    if (TERMINAL_STATUSES.has(input.status) && !deployment.finishedAt) {
      const finishedAt = new Date();
      deployment.finishedAt = finishedAt;
      deployment.durationSeconds = Math.max(
        0,
        Math.round((finishedAt.getTime() - deployment.startedAt.getTime()) / 1000),
      );
    }
  }

  if (input.version !== undefined) deployment.version = input.version;
  if (input.branch !== undefined) deployment.branch = input.branch;
  if (input.commitSha !== undefined) deployment.commitSha = input.commitSha;
  if (input.notes !== undefined) deployment.notes = input.notes;

  await deployment.save();

  await logActivity({
    actorId: user.id,
    projectId: deployment.projectId.toString(),
    entityType: 'deployment',
    entityId: deployment.id,
    action: 'deployment.updated',
    metadata: { fields },
  });

  if (previousStatus !== undefined && input.status !== undefined) {
    await logActivity({
      actorId: user.id,
      projectId: deployment.projectId.toString(),
      entityType: 'deployment',
      entityId: deployment.id,
      action: 'deployment.status_changed',
      metadata: { from: previousStatus, to: input.status },
    });
  }

  return presentDeployment(deployment);
}

export async function updateDeploymentStatus(
  user: AccessUser,
  id: string,
  status: DeploymentStatus,
): Promise<DeploymentPresenter> {
  const deployment = await DeploymentModel.findById(id);
  if (!deployment) {
    throw AppError.notFound('Deployment not found');
  }

  await assertProjectAccess(user, deployment.projectId.toString(), 'write');

  const allowed = VALID_STATUS_TRANSITIONS[deployment.status];
  if (!allowed.includes(status)) {
    throw AppError.invalidTransition(
      `Cannot transition deployment from ${deployment.status} to ${status}`,
    );
  }

  const previousStatus = deployment.status;
  deployment.status = status;

  if (TERMINAL_STATUSES.has(status) && !deployment.finishedAt) {
    const finishedAt = new Date();
    deployment.finishedAt = finishedAt;
    deployment.durationSeconds = Math.max(
      0,
      Math.round((finishedAt.getTime() - deployment.startedAt.getTime()) / 1000),
    );
  }

  await deployment.save();

  await logActivity({
    actorId: user.id,
    projectId: deployment.projectId.toString(),
    entityType: 'deployment',
    entityId: deployment.id,
    action: 'deployment.status_changed',
    metadata: { from: previousStatus, to: status },
  });

  return presentDeployment(deployment);
}

export async function deleteDeployment(
  user: AccessUser,
  id: string,
): Promise<void> {
  const deployment = await DeploymentModel.findById(id);
  if (!deployment) {
    throw AppError.notFound('Deployment not found');
  }

  await assertProjectAccess(user, deployment.projectId.toString(), 'write');

  await DeploymentModel.deleteOne({ _id: deployment._id });

  await logActivity({
    actorId: user.id,
    projectId: deployment.projectId.toString(),
    entityType: 'deployment',
    entityId: deployment.id,
    action: 'deployment.deleted',
    metadata: {
      environment: deployment.environment,
      version: deployment.version,
    },
  });
}

export async function assertDeploymentInProject(
  deploymentId: string,
  projectId: string,
): Promise<void> {
  const deployment = await DeploymentModel.findById(deploymentId).select('projectId');
  if (!deployment || deployment.projectId.toString() !== projectId) {
    throw AppError.notFound('Deployment not found in project');
  }
}
