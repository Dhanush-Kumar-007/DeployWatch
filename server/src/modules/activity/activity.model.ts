import {
  model,
  Schema,
  Types,
  type HydratedDocument,
} from 'mongoose';
import {
  ACTIVITY_ACTIONS,
  ACTIVITY_ENTITY_TYPES,
  type ActivityAction,
  type ActivityEntityType,
} from '../../common/constants/enums';
import { toJsonTransform } from '../../common/utils/toJsonTransform';

export interface ActivityLog {
  actorId: Types.ObjectId;
  projectId?: Types.ObjectId;
  entityType: ActivityEntityType;
  entityId: Types.ObjectId;
  action: ActivityAction;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export type ActivityLogDocument = HydratedDocument<ActivityLog>;

const activityLogSchema = new Schema<ActivityLog>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project' },
    entityType: { type: String, enum: ACTIVITY_ENTITY_TYPES, required: true },
    entityId: { type: Schema.Types.ObjectId, required: true },
    action: { type: String, enum: ACTIVITY_ACTIONS, required: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'activitylogs',
    toJSON: { transform: toJsonTransform },
  },
);

activityLogSchema.index({ projectId: 1, createdAt: -1 });
activityLogSchema.index({ actorId: 1, createdAt: -1 });
activityLogSchema.index({ entityType: 1, entityId: 1 });

export const ActivityLogModel =
  model<ActivityLog>('ActivityLog', activityLogSchema);
