import {
  model,
  Schema,
  Types,
  type HydratedDocument,
} from 'mongoose';
import { toJsonTransform } from '../../common/utils/toJsonTransform';

export interface ProjectMember {
  userId: Types.ObjectId;
  addedAt: Date;
}

export interface Project {
  name: string;
  key: string;
  description?: string;
  repositoryUrl?: string;
  ownerId: Types.ObjectId;
  members: ProjectMember[];
  isArchived: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export type ProjectDocument = HydratedDocument<Project>;

const projectMemberSchema = new Schema<ProjectMember>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const projectSchema = new Schema<Project>(
  {
    name: { type: String, required: true, trim: true, minlength: 3, maxlength: 80 },
    key: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      match: /^[A-Z][A-Z0-9]{1,9}$/,
    },
    description: { type: String, maxlength: 500 },
    repositoryUrl: {
      type: String,
      validate: {
        validator: (value: string | undefined) =>
          value === undefined || /^https?:\/\//i.test(value),
        message: 'Repository URL must start with http:// or https://',
      },
    },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    members: {
      type: [projectMemberSchema],
      default: [],
      validate: {
        validator: (members: ProjectMember[]) => {
          const userIds = members.map(({ userId }) => userId.toString());
          return new Set(userIds).size === userIds.length;
        },
        message: 'Project members must have unique user IDs',
      },
    },
    isArchived: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    collection: 'projects',
    toJSON: { transform: toJsonTransform },
  },
);

projectSchema.index({ ownerId: 1 });
projectSchema.index({ 'members.userId': 1 });
projectSchema.index({ isArchived: 1 });

export const ProjectModel =
  model<Project>('Project', projectSchema);
