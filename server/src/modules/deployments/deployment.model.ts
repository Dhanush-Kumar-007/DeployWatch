import {
  model,
  Schema,
  Types,
  type HydratedDocument,
} from 'mongoose';
import {
  DEPLOYMENT_STATUSES,
  ENVIRONMENTS,
  type DeploymentStatus,
  type Environment,
} from '../../common/constants/enums';
import { toJsonTransform } from '../../common/utils/toJsonTransform';

export interface Deployment {
  projectId: Types.ObjectId;
  environment: Environment;
  version: string;
  branch: string;
  commitSha?: string;
  status: DeploymentStatus;
  triggeredById: Types.ObjectId;
  notes?: string;
  startedAt: Date;
  finishedAt?: Date;
  durationSeconds?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export type DeploymentDocument = HydratedDocument<Deployment>;

const deploymentSchema = new Schema<Deployment>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    environment: { type: String, enum: ENVIRONMENTS, required: true },
    version: { type: String, required: true, trim: true, minlength: 1, maxlength: 50 },
    branch: { type: String, trim: true, default: 'main', maxlength: 100 },
    commitSha: {
      type: String,
      trim: true,
      match: /^[a-f0-9]{7,40}$/i,
    },
    status: { type: String, enum: DEPLOYMENT_STATUSES, default: 'pending' },
    triggeredById: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    notes: { type: String, maxlength: 1000 },
    startedAt: { type: Date, default: Date.now },
    finishedAt: { type: Date },
    durationSeconds: { type: Number, min: 0 },
  },
  {
    timestamps: true,
    collection: 'deployments',
    toJSON: { transform: toJsonTransform },
  },
);

deploymentSchema.index({ projectId: 1, startedAt: -1 });
deploymentSchema.index({ projectId: 1, environment: 1, status: 1 });
deploymentSchema.index({ status: 1, startedAt: -1 });

export const DeploymentModel =
  model<Deployment>('Deployment', deploymentSchema);
