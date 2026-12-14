import { z } from 'zod';
import {
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
} from '../../common/constants/enums';
import { objectIdSchema } from '../../common/utils/zodHelpers';

export const createIncidentBody = z
  .object({
    projectId: objectIdSchema,
    deploymentId: objectIdSchema.optional(),
    title: z.string().trim().min(5).max(120),
    description: z.string().max(2000).optional(),
    severity: z.enum(INCIDENT_SEVERITIES),
    assigneeId: objectIdSchema.optional(),
  })
  .strict();

export const updateIncidentBody = z
  .object({
    title: z.string().trim().min(5).max(120).optional(),
    description: z.string().max(2000).optional(),
    severity: z.enum(INCIDENT_SEVERITIES).optional(),
    status: z.enum(INCIDENT_STATUSES).optional(),
    assigneeId: objectIdSchema.nullable().optional(),
    deploymentId: objectIdSchema.nullable().optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.title !== undefined ||
      value.description !== undefined ||
      value.severity !== undefined ||
      value.status !== undefined ||
      value.assigneeId !== undefined ||
      value.deploymentId !== undefined,
    'At least one field is required',
  );

export const updateIncidentStatusBody = z
  .object({
    status: z.enum(INCIDENT_STATUSES),
    message: z.string().trim().min(1).max(1000).optional(),
  })
  .strict();

export const addIncidentUpdateBody = z
  .object({
    message: z.string().trim().min(1).max(1000),
    status: z.enum(INCIDENT_STATUSES).optional(),
  })
  .strict();

export const listIncidentsQuery = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    projectId: objectIdSchema.optional(),
    severity: z.enum(INCIDENT_SEVERITIES).optional(),
    status: z.enum(INCIDENT_STATUSES).optional(),
    deploymentId: objectIdSchema.optional(),
    assigneeId: objectIdSchema.optional(),
    sortBy: z
      .enum(['createdAt', 'updatedAt', 'severity', 'status', 'resolvedAt'])
      .default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  })
  .strict();

export const idParams = z
  .object({
    id: objectIdSchema,
  })
  .strict();
