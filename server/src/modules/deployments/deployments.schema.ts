import { z } from 'zod';
import {
  DEPLOYMENT_STATUSES,
  ENVIRONMENTS,
} from '../../common/constants/enums';
import { objectIdSchema } from '../../common/utils/zodHelpers';

const commitShaSchema = z
  .string()
  .trim()
  .regex(/^[a-f0-9]{7,40}$/i, 'Commit SHA must be 7 to 40 hex characters');

export const createDeploymentBody = z
  .object({
    projectId: objectIdSchema,
    environment: z.enum(ENVIRONMENTS),
    version: z.string().trim().min(1).max(50),
    branch: z.string().trim().min(1).max(100).default('main'),
    commitSha: commitShaSchema.optional(),
    notes: z.string().max(1000).optional(),
  })
  .strict();

export const updateDeploymentBody = z
  .object({
    version: z.string().trim().min(1).max(50).optional(),
    branch: z.string().trim().min(1).max(100).optional(),
    commitSha: commitShaSchema.optional(),
    notes: z.string().max(1000).optional(),
    status: z.enum(DEPLOYMENT_STATUSES).optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.version !== undefined ||
      value.branch !== undefined ||
      value.commitSha !== undefined ||
      value.notes !== undefined ||
      value.status !== undefined,
    'At least one field is required',
  );

export const updateDeploymentStatusBody = z
  .object({
    status: z.enum(DEPLOYMENT_STATUSES),
  })
  .strict();

export const listDeploymentsQuery = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    projectId: objectIdSchema.optional(),
    environment: z.enum(ENVIRONMENTS).optional(),
    status: z.enum(DEPLOYMENT_STATUSES).optional(),
    sortBy: z
      .enum(['startedAt', 'createdAt', 'updatedAt', 'version', 'status', 'environment'])
      .default('startedAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  })
  .strict();

export const idParams = z
  .object({
    id: objectIdSchema,
  })
  .strict();
