import {
  model,
  Schema,
  Types,
  type HydratedDocument,
} from 'mongoose';
import {
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  type IncidentSeverity,
  type IncidentStatus,
} from '../../common/constants/enums';
import { toJsonTransform } from '../../common/utils/toJsonTransform';

export interface IncidentUpdate {
  message: string;
  previousStatus?: IncidentStatus;
  status?: IncidentStatus;
  authorId: Types.ObjectId;
  createdAt: Date;
}

export interface Incident {
  projectId: Types.ObjectId;
  deploymentId?: Types.ObjectId;
  title: string;
  description?: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  reportedById: Types.ObjectId;
  assigneeId?: Types.ObjectId;
  updates: IncidentUpdate[];
  resolvedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

export type IncidentDocument = HydratedDocument<Incident>;

const incidentUpdateSchema = new Schema<IncidentUpdate>(
  {
    message: { type: String, required: true, minlength: 1, maxlength: 1000 },
    previousStatus: { type: String, enum: INCIDENT_STATUSES },
    status: { type: String, enum: INCIDENT_STATUSES },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const incidentSchema = new Schema<Incident>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    deploymentId: { type: Schema.Types.ObjectId, ref: 'Deployment' },
    title: { type: String, required: true, trim: true, minlength: 5, maxlength: 120 },
    description: { type: String, maxlength: 2000 },
    severity: { type: String, enum: INCIDENT_SEVERITIES, required: true },
    status: { type: String, enum: INCIDENT_STATUSES, default: 'open' },
    reportedById: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    assigneeId: { type: Schema.Types.ObjectId, ref: 'User' },
    updates: { type: [incidentUpdateSchema], default: [] },
    resolvedAt: { type: Date },
  },
  {
    timestamps: true,
    collection: 'incidents',
    toJSON: { transform: toJsonTransform },
  },
);

incidentSchema.index({ projectId: 1, status: 1, createdAt: -1 });
incidentSchema.index({ projectId: 1, severity: 1 });
incidentSchema.index({ assigneeId: 1 });
incidentSchema.index({ deploymentId: 1 });

export const IncidentModel =
  model<Incident>('Incident', incidentSchema);
