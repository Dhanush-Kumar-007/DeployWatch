import { Types } from 'mongoose';
import { ActivityLogModel } from './activity.model';
import * as projectsService from '../projects/projects.service';
import type {
  ActivityAction,
  ActivityEntityType,
  Role,
} from '../../common/constants/enums';

export interface ActivityUser {
  id: string;
  role: Role;
}

export async function logActivity(input: {
  actorId: string;
  projectId?: string;
  entityType: ActivityEntityType;
  entityId: string;
  action: ActivityAction;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await ActivityLogModel.create({
      actorId: new Types.ObjectId(input.actorId),
      projectId: input.projectId ? new Types.ObjectId(input.projectId) : undefined,
      entityType: input.entityType,
      entityId: new Types.ObjectId(input.entityId),
      action: input.action,
      metadata: input.metadata ?? {},
    });
  } catch (error) {
    console.error('Failed to record activity log', error);
  }
}

export async function listActivity(input: {
  user: ActivityUser;
  page: number;
  limit: number;
  projectId?: string;
  entityType?: ActivityEntityType;
  action?: ActivityAction;
}): Promise<{ items: Array<{
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  projectId?: string;
  metadata: Record<string, unknown>;
  actor: { id: string; name: string } | null;
  createdAt: string;
}>; total: number }> {
  if (input.projectId) {
    await projectsService.assertProjectAccess(input.user, input.projectId, 'read');
  }

  const filter: Record<string, unknown> = {};
  if (input.entityType) filter.entityType = input.entityType;
  if (input.action) filter.action = input.action;

  if (input.projectId) {
    filter.projectId = new Types.ObjectId(input.projectId);
  } else if (input.user.role !== 'admin') {
    const scope = await projectsService.getAccessibleProjectIds(input.user);
    if (!scope.all) {
      filter.$or = [
        { projectId: { $in: scope.ids } },
      ];
    }
  }

  const [logs, total] = await Promise.all([
    ActivityLogModel.find(filter).populate('actorId', 'name').sort({ createdAt: -1 }).skip((input.page - 1) * input.limit).limit(input.limit),
    ActivityLogModel.countDocuments(filter),
  ]);

  const items = logs.map((log) => {
    const actorValue = log.actorId as unknown;
    const actorRecord =
      typeof actorValue === 'object' && actorValue !== null && 'name' in actorValue
        ? (actorValue as { _id?: Types.ObjectId; id?: string; name?: string })
        : null;
    return {
      id: log.id,
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId.toString(),
      projectId: log.projectId?.toString(),
      metadata: log.metadata,
      actor: actorRecord
        ? { id: actorRecord.id ?? actorRecord._id?.toString() ?? '', name: actorRecord.name ?? '' }
        : null,
      createdAt: log.createdAt.toISOString(),
    };
  });
  return { items, total };
}
