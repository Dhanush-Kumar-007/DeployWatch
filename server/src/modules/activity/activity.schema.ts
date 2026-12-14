import { z } from 'zod';
import {
  ACTIVITY_ACTIONS,
  ACTIVITY_ENTITY_TYPES,
} from '../../common/constants/enums';
import { objectIdSchema } from '../../common/utils/zodHelpers';

export const listActivityQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  projectId: objectIdSchema.optional(),
  entityType: z.enum(ACTIVITY_ENTITY_TYPES).optional(),
  action: z.enum(ACTIVITY_ACTIONS).optional(),
}).strict();
