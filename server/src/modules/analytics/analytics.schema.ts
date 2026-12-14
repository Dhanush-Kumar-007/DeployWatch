import { z } from 'zod';
import { objectIdSchema } from '../../common/utils/zodHelpers';

export const analyticsOverviewQuery = z
  .object({
    projectId: objectIdSchema.optional(),
    days: z.enum(['7', '30', '90']).default('30'),
  })
  .strict();
