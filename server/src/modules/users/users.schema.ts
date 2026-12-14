import { z } from 'zod';
import { ROLES } from '../../common/constants/enums';
import { objectIdSchema } from '../../common/utils/zodHelpers';

export const listUsersQuery = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    role: z.enum(ROLES).optional(),
    search: z.string().trim().max(50).optional(),
  })
  .strict();

export const updateRoleBody = z
  .object({ role: z.enum(ROLES) })
  .strict();

export const idParams = z
  .object({ id: objectIdSchema })
  .strict();
