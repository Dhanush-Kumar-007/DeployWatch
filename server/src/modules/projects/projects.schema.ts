import { z } from 'zod';
import { objectIdSchema } from '../../common/utils/zodHelpers';

const httpUrl = z.string().url().refine(
  (value) => /^https?:\/\//i.test(value),
  'Repository URL must start with http:// or https://',
);

export const createProjectBody = z.object({
  name: z.string().trim().min(3).max(80),
  key: z.string().trim().toUpperCase().refine(
    (value) => /^[A-Z][A-Z0-9]{1,9}$/.test(value),
    'Key must match /^[A-Z][A-Z0-9]{1,9}$/',
  ),
  description: z.string().max(500).optional(),
  repositoryUrl: httpUrl.optional(),
}).strict();

export const updateProjectBody = z.object({
  name: z.string().trim().min(3).max(80).optional(),
  description: z.string().max(500).optional(),
  repositoryUrl: httpUrl.optional(),
}).refine(
  (value) => value.name !== undefined || value.description !== undefined || value.repositoryUrl !== undefined,
  'At least one field is required',
).strict();

export const listProjectsQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  search: z.string().trim().max(50).optional(),
  archived: z.enum(['true', 'false', 'all']).default('false'),
}).strict();

export const idParams = z.object({ id: objectIdSchema }).strict();
export const memberParams = z.object({
  id: objectIdSchema,
  userId: objectIdSchema,
}).strict();
export const addMemberBody = z.object({ userId: objectIdSchema }).strict();
